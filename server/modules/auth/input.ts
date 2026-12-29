import { LIMITS } from "../../../shared/domain";
import { type Body, badRequest, required } from "../../http";

export function newPassword(body: Body, key = "password") {
  const value = body[key]; // sin recortar: los espacios forman parte de la contraseña
  if (typeof value !== "string" || value.length < LIMITS.passwordMin || value.length > LIMITS.password)
    throw badRequest("passwordLength", { min: LIMITS.passwordMin, max: LIMITS.password });
  return value;
}

export function newAccount(body: Body) {
  const username = required(body, "username", LIMITS.username, "usernameRequired");
  if (!/^[\w.-]+$/.test(username)) throw badRequest("usernameChars");
  const name = required(body, "name", LIMITS.person, "nameRequired");
  return { username, name, password: newPassword(body) };
}
