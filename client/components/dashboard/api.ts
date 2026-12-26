import { auth } from "@/app/firebase/firebase";
export async function api<T>(
  path: string,
  body?: object,
  signal?: AbortSignal,
  method = body ? "POST" : "GET",
): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw Error("Sign in again to continue.");
  const token = await user.getIdToken();
  const audio = body instanceof Blob;
  const res = await fetch(process.env.NEXT_PUBLIC_API_URL + "/api/" + path, {
    method,
    signal,
    headers: {
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": audio ? body.type : "application/json" } : {}),
    },
    body: audio ? body : body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data)
    throw Error(
      data?.message || "Couldn’t load this right now. Please try again.",
    );
  return data;
}
