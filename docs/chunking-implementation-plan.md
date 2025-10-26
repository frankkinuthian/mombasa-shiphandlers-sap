# Chunking Implementation Plan for Document Parser

## Current System Overview

### Architecture Flow

```
Gmail Email (with attachments)
    ↓
[GET /api/parse-documents]
    ↓
Fetch emails from Supabase (status: pending/failed)
    ↓
For each email with attachments:
    ↓
    Download attachment via Composio + OpenAI
    ↓
    Parse file (Excel/PDF) → Extract text
    ↓
    Send ALL text to GPT-4o → Extract products JSON
    ↓
    Insert ALL products to quotation_items table
    ↓
    Mark email as "parsed"
```

### Current Bottlenecks

1. **Large payload to LLM** - Entire document content sent in single request
2. **Token costs** - GPT-4o processes potentially 50k+ tokens per document
3. **Timeout risk** - Large files may exceed API timeout limits
4. **Memory usage** - All products held in memory before batch insert
5. **No progress tracking** - All-or-nothing processing per attachment

---

## Proposed Chunking Strategy

### High-Level Approach

**Chunk at the product extraction phase**, not the raw text phase. This maintains data integrity while reducing LLM payload size.

### New Architecture Flow

```
Gmail Email (with attachments)
    ↓
[GET /api/parse-documents]
    ↓
Fetch emails from Supabase (status: pending/failed)
    ↓
For each email with attachments:
    ↓
    Download attachment via Composio + OpenAI
    ↓
    Parse file (Excel/PDF) → Extract text
    ↓
    ┌─────────────────────────────────────┐
    │ NEW: Split text into chunks         │
    │ - Chunk size: 8000-10000 chars      │
    │ - Smart splitting (by row/section)  │
    └─────────────────────────────────────┘
    ↓
    For each chunk:
        ↓
        Send chunk to GPT-4o → Extract products JSON
        ↓
        ┌─────────────────────────────────────┐
        │ NEW: Stream to database immediately │
        │ - Insert products with chunk_index  │
        │ - Link to attachment metadata       │
        └─────────────────────────────────────┘
    ↓
    Mark email as "parsed"
```

---

## Implementation Details

### Phase 1: Add Chunk Tracking to Database

**File:** Supabase migration

**Changes:**
```sql
-- Add chunk tracking to quotation_items
ALTER TABLE quotation_items
ADD COLUMN chunk_index INTEGER DEFAULT 0;

-- Add index for efficient chunk queries
CREATE INDEX idx_quotation_items_chunk
ON quotation_items(message_id, attachment_index, chunk_index);
```

**Purpose:**
- Track which chunk each product originated from
- Enable debugging and partial failure recovery
- Maintain attachment relationship per chunk

---

### Phase 2: Implement Text Chunking Logic

**File:** `app/api/parse-documents/route.ts`

**Location:** After line 244 (after textContent is extracted)

**New Function:**
```typescript
function chunkText(text: string, maxChunkSize: number): string[] {
  // Smart chunking that respects product boundaries
  const lines = text.split('\n');
  const chunks: string[] = [];
  let currentChunk = '';

  for (const line of lines) {
    if (currentChunk.length + line.length > maxChunkSize && currentChunk.length > 0) {
      chunks.push(currentChunk);
      currentChunk = line + '\n';
    } else {
      currentChunk += line + '\n';
    }
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  return chunks;
}
```

**Constants:**
```typescript
const MAX_CHUNK_SIZE = 8000; // characters (~2000 tokens)
const MAX_TOKENS_PER_REQUEST = 4000; // leave room for response
```

**Usage:**
```typescript
// After line 244
const chunks = chunkText(textContent, MAX_CHUNK_SIZE);
console.log(`📦 Split into ${chunks.length} chunks`);
```

---

### Phase 3: Process Chunks Sequentially

**File:** `app/api/parse-documents/route.ts`

**Location:** Replace lines 248-288 (current product extraction + insert)

**New Logic:**
```typescript
let totalProductsExtracted = 0;

for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
  console.log(`🔍 Processing chunk ${chunkIndex + 1}/${chunks.length}`);

  // Extract products from this chunk
  const parseResponse = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `Parse product data. Return JSON:
{
  "products": [
    {"product_code": "CODE", "item_name": "Name", "unit": "UNIT", "quantity": 10}
  ]
}`,
      },
      {
        role: "user",
        content: chunks[chunkIndex],
      },
    ],
    max_tokens: 4096,
    temperature: 0,
  });

  const extractedResponse = parseResponse.choices[0].message.content;
  const jsonMatch = extractedResponse?.match(/\{[\s\S]*\}/);

  if (!jsonMatch) {
    console.warn(`⚠️ No JSON found in chunk ${chunkIndex}, skipping`);
    continue;
  }

  const extracted = JSON.parse(jsonMatch[0]) as {
    products: ExtractedProduct[];
  };

  console.log(`✅ Extracted ${extracted.products.length} products from chunk ${chunkIndex}`);

  // Insert products with chunk tracking
  const itemsToInsert = extracted.products.map((product) => ({
    message_id: email.id,
    attachment_filename: attachment.filename,
    attachment_index: attachmentIndex,
    chunk_index: chunkIndex, // NEW: Track which chunk this came from
    product_code: product.product_code || null,
    item_name: product.item_name,
    unit: product.unit || null,
    quantity: product.quantity,
    raw_data: product,
  }));

  const { error: insertError } = await supabase
    .from("quotation_items")
    .insert(itemsToInsert);

  if (insertError) {
    console.error(`❌ Failed to insert chunk ${chunkIndex}:`, insertError);
    // Continue processing other chunks
    continue;
  }

  totalProductsExtracted += extracted.products.length;
  console.log(`💾 Saved ${itemsToInsert.length} products from chunk ${chunkIndex}`);
}

console.log(`✅ Total products extracted: ${totalProductsExtracted}`);
```

---

### Phase 4: Update Agent Runs Logging

**File:** `app/api/parse-documents/route.ts`

**Location:** Line 290-297 (agent_runs success logging)

**Changes:**
```typescript
await supabase.from("agent_runs").insert({
  message_id: email.id,
  agent_type: "document_parser",
  status: "completed",
  input_data: {
    attachment: attachment.filename,
    attachment_index: attachmentIndex,
    chunks_processed: chunks.length, // NEW
  },
  output_data: {
    products_extracted: totalProductsExtracted, // Use total instead
    chunks_processed: chunks.length, // NEW
  },
});
```

---

## Advanced Optimization (Phase 5 - Optional)

### Parallel Chunk Processing

**Benefit:** Process multiple chunks simultaneously for faster completion

**Implementation:**
```typescript
// Process chunks in parallel (batches of 3)
const PARALLEL_CHUNKS = 3;
const chunkBatches = [];

for (let i = 0; i < chunks.length; i += PARALLEL_CHUNKS) {
  chunkBatches.push(chunks.slice(i, i + PARALLEL_CHUNKS));
}

let totalProductsExtracted = 0;

for (const batch of chunkBatches) {
  const batchPromises = batch.map(async (chunk, batchIndex) => {
    const chunkIndex = chunkBatches.indexOf(batch) * PARALLEL_CHUNKS + batchIndex;

    // ... same extraction logic as Phase 3
    // ... but wrapped in Promise.all()
  });

  const results = await Promise.all(batchPromises);
  totalProductsExtracted += results.reduce((sum, count) => sum + count, 0);
}
```

**Risk:** Rate limiting on OpenAI API (mitigate with retry logic)

---

## Benefits Summary

| Aspect | Before | After |
|--------|--------|-------|
| **LLM Token Usage** | ~50k tokens/document | ~10k tokens/chunk × N chunks |
| **Memory Usage** | All products in memory | Streamed to DB per chunk |
| **Error Recovery** | Lose entire document | Partial success (chunks 1-N saved) |
| **Progress Tracking** | None | Per-chunk logging |
| **Timeout Risk** | High for large files | Low (small API calls) |
| **Cost Visibility** | Per document | Per chunk (more granular) |

---

## Rollout Plan

### Step 1: Database Migration
- Add `chunk_index` column
- Add index for chunk queries
- Test with existing data

### Step 2: Implement Chunking (Sequential)
- Add `chunkText()` helper function
- Update product extraction loop
- Update database inserts with chunk_index
- Deploy and monitor

### Step 3: Monitor & Optimize
- Track chunk sizes in logs
- Measure token reduction
- Adjust `MAX_CHUNK_SIZE` based on results

### Step 4 (Optional): Parallel Processing
- Implement batch processing
- Add rate limit handling
- A/B test performance gains

---

## Testing Strategy

### Unit Tests
```typescript
// Test chunking logic
describe('chunkText', () => {
  it('should split text into chunks of max size', () => {
    const text = 'Product 1\nProduct 2\n...';
    const chunks = chunkText(text, 100);
    expect(chunks.every(c => c.length <= 100)).toBe(true);
  });

  it('should not split in middle of product line', () => {
    // Ensure smart boundary detection
  });
});
```

### Integration Tests
1. Test with small Excel file (1 chunk expected)
2. Test with large Excel file (5+ chunks expected)
3. Test with PDF document
4. Verify chunk_index increments correctly
5. Verify all products saved with correct metadata

### Manual Testing
1. Process existing "failed" emails
2. Verify product count matches original parsing
3. Check agent_runs logs for chunk metadata
4. Query products by chunk to verify distribution

---

## Rollback Plan

If chunking causes issues:

1. **Immediate:** Revert API route to previous version
2. **Database:** `chunk_index` column can remain (defaults to 0)
3. **Data integrity:** No data loss - column is additive only

---

## Future Enhancements

1. **Smart chunk boundaries** - Detect section headers in Excel/PDF
2. **Chunk caching** - Store chunks for reprocessing without re-parsing
3. **Resume on failure** - Track last processed chunk per attachment
4. **Chunk compression** - Deduplicate similar chunks (e.g., repeated headers)
5. **Adaptive chunk sizing** - Larger chunks for simple data, smaller for complex

---

## Questions for Review

1. Should chunks be processed in parallel or sequentially?
2. What's the ideal chunk size? (8k chars vs 10k chars vs token-based)
3. Should failed chunks retry automatically?
4. Do we need chunk-level agent_runs entries (vs attachment-level)?
5. Should chunk_index be exposed in the UI for debugging?
