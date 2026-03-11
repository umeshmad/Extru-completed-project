import { auth, toNextJsHandler } from "@extru/auth";

export const { GET, POST } = toNextJsHandler(auth);
