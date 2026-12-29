import { LIMITS } from "../../../shared/domain";
import { type Body, badRequest, required } from "../../http";

export function newPassword(body: Body, key = "password") {
  const value = body[key]; // sin recortar: los espacios forman parte de la contraseña
  if (typeof value !== "string" || value.length < LIMITS.passwordMin || value.length > LIMITS.password)
    throw badRequest(`La contraseña debe tener entre ${LIMITS.passwordMin} y ${LIMITS.password} caracteres`);
  return value;
}

export function newAccount(body: Body) {
  const username = required(body, "username", LIMITS.username, "El usuario es obligatorio");
  if (!/^[\w.-]+$/.test(username)) throw badRequest("Usuario: solo letras, números, punto, guion y guion bajo");
  const name = required(body, "name", LIMITS.person, "El nombre es obligatorio");
  return { username, name, password: newPassword(body) };
}
