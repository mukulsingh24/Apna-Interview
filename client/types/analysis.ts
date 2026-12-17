export type Factor = {
  label: string;
  points: number;
  max: number;
  evidence: string;
  improve: string;
};
export interface Analysis {
  examples?: string[];
  factors?: Factor[];
  id?: number;
  firebaseUid?: string;
  fileName?: string | null;
  atsScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missingSections: string[];
  suggestions: string[];
  createdAt?: string;
}
