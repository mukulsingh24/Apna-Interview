import { createContext } from "react";

type ResumeState = { resume: string; setResume: (text: string) => void };
export const ResumeContext = createContext<ResumeState>({
  resume: "",
  setResume: () => {
    throw new Error("Missing resume provider");
  },
});
