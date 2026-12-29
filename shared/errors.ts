// Errores que la API puede devolver. `code` es estable: la interfaz lo traduce; `error` sigue en español para MCP y otros clientes.
const FIELD_ES: Record<string, string> = { description: "Descripción", assignee: "Responsable" };
const field = (key: string) => FIELD_ES[key] ?? key;

export const ERRORS_ES = {
  notFound: () => "No encontrado",
  internal: () => "Error interno",
  tooLarge: () => "La petición es demasiado grande",
  contentType: () => "Se esperaba Content-Type: application/json",
  invalidJson: () => "JSON inválido",
  expectedText: (p: { field: string }) => `${field(p.field)}: se esperaba texto`,
  tooLong: (p: { field: string; max: number }) => `${field(p.field)}: máximo ${p.max} caracteres`,
  badChar: (p: { field: string }) => `${field(p.field)}: carácter no permitido`,
  badSignature: () => "Firma no válida",
  forbidden: () => "No tienes permiso para esta acción",
  signIn: () => "Inicia sesión",
  setupCode: () => "Código de instalación incorrecto (míralo en la consola del servidor)",
  alreadySetup: () => "La instalación ya está hecha",
  tooManyAttempts: () => "Demasiados intentos. Espera un minuto.",
  badCredentials: () => "Usuario o contraseña incorrectos",
  wrongPassword: () => "La contraseña actual no es correcta",
  passwordLength: (p: { min: number; max: number }) => `La contraseña debe tener entre ${p.min} y ${p.max} caracteres`,
  usernameRequired: () => "El usuario es obligatorio",
  usernameChars: () => "Usuario: solo letras, números, punto, guion y guion bajo",
  nameRequired: () => "El nombre es obligatorio",
  userExists: () => "Ese usuario ya existe",
  userNotFound: () => "Usuario no encontrado",
  noSuchUser: () => "Ese usuario no existe",
  deleteSelf: () => "No puedes eliminar tu propia cuenta",
  tokenNameRequired: () => "Ponle un nombre al token",
  tokenDays: (p: { days: string }) => `Caducidad: elige ${p.days} días`,
  tokenNotFound: () => "Token no encontrado",
  projectNotFound: () => "Proyecto no encontrado",
  invalidRole: () => "Rol inválido",
  ownerRequired: () => "El proyecto necesita un propietario",
  notMember: () => "No es miembro del proyecto",
  taskNotFound: () => "Tarea no encontrada",
  titleRequired: () => "El título es obligatorio",
  invalidStatus: () => "Estado inválido",
  invalidPriority: () => "Prioridad inválida",
  invalidDependency: () => "Dependencia inválida",
  circularDependency: () => "Dependencia circular: esa tarea ya depende de esta (quizá a través de una tarea en la papelera)",
  invalidAssignee: () => "Responsable inválido: debe ser miembro del proyecto o administrador",
  assigneeById: () => "Usa assignee_id (id de usuario) para asignar el responsable",
  noteEmpty: () => "La nota no puede estar vacía",
  invalidTag: () => "Tag inválido",
  blockerNotFound: () => "Bloqueo no encontrado",
  resolvedBoolean: () => "resolved debe ser true o false",
};

export type ErrorCode = keyof typeof ERRORS_ES;
export type ErrorParams<C extends ErrorCode> = Parameters<(typeof ERRORS_ES)[C]>;

/** Cuerpo de una respuesta de error. */
export function errorBody<C extends ErrorCode>(code: C, ...params: ErrorParams<C>) {
  const message = ERRORS_ES[code] as (...p: unknown[]) => string;
  return { error: message(...params), code, params: params[0] };
}
