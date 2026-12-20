export type UserRole = 'admin' | 'consultant' | 'resident' | 'intern' | 'staff';
export type BoardAccess = 'viewer' | 'commenter' | 'editor' | 'owner';

export interface User {
  id: string;
  displayName: string;
  role: UserRole;
  orgId: string;
}

export interface TokenResponse {
  accessToken: string;
  accessExpiresAt: string;
  refreshToken: string;
  user: User;
}

export interface GuestResponse {
  guestKey: string;
  session: TokenResponse;
}

export interface LoginOption {
  userId: string;
  displayName: string;
  role: UserRole;
  orgId: string;
  orgName: string;
}

export interface MfaChallenge {
  challengeId: string;
  expiresAt: string;
  devCode: string | null;
}

export interface CaseItem {
  caseRef: string;
  patientRef: string;
  patientName: string | null;
  patientAge: number | null;
  patientSex: string | null;
  title: string;
  ward: string;
  bed: string;
  department: string;
  boardCount: number;
}

export interface Board {
  id: string;
  title: string;
  caseRef: string | null;
  caseTitle: string | null;
  lastSeq: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface BoardDetail {
  board: Board;
  access: BoardAccess;
  patientName: string | null;
  ward: string | null;
  bed: string | null;
}

export interface OutboxItem {
  id: string;
  channel: string;
  recipient: string;
  subject: string;
  body: string;
  boardId: string | null;
  createdAt: string;
}

export interface UploadedModel {
  id: string;
  title: string;
  byteSize: number;
  createdAt: string;
  /** "library" = curated medical library shared by all hospitals; "uploaded" = this hospital's own files. */
  source: 'library' | 'uploaded';
  category: string | null;
  license: string | null;
  attribution: string | null;
  sourceUrl: string | null;
  keywords: string[];
  parts: number | null;
  thumbnailAssetId: string | null;
}
