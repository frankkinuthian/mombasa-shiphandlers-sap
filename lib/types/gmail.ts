export interface GmailMessage {
  id: string;
  threadId: string;
}

export interface GmailHeader {
  name: string;
  value: string;
}

export interface GmailPayload {
  headers: GmailHeader[];
  body?: {
    data?: string;
  };
  parts?: Array<{
    filename: string;
    mimeType: string;
    body: {
      attachmentId?: string;
      size?: number;
    };
  }>;
}

export interface GmailMessageDetail {
  id: string;
  threadId: string;
  payload: GmailPayload;
  internalDate: string;
}

export interface GmailListResponse {
  messages?: GmailMessage[];
  nextPageToken?: string;
  resultSizeEstimate?: number;
}
