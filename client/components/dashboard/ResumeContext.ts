import { createContext, useContext } from "react";
import type { Analysis } from "@/types/analysis";

export type Profile = {
  fullName: string;
  targetRole: string;
  experienceLevel: string;
  skills: string[];
  education: string;
};
export const blank: Profile = {
  fullName: "",
  targetRole: "",
  experienceLevel: "",
  skills: [],
  education: "",
};
type Workspace = {
  profile: Profile;
  setProfile: (p: Profile) => void;
  profileError: boolean;
  resume: string;
  setResume: (text: string, report?: Analysis) => void;
  report?: Analysis;
  description: string;
  setDescription: (value: string) => void;
};
export const ResumeContext = createContext<Workspace>({
  profile: blank,
  setProfile: () => {},
  profileError: false,
  resume: "",
  setResume: () => {},
  description: "",
  setDescription: () => {},
});
export function useWorkspace() {
  return useContext(ResumeContext);
}
