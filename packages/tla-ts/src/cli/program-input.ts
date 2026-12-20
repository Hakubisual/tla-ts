export const GLOB_CHARACTERS = /[*?[{]/;

export const isProgramPath = (path: string) => /\.(?:[cm]?[jt]s|[jt]sx)$/.test(path);

export const isProgramArgument = (argument: string) =>
  isProgramPath(argument) || GLOB_CHARACTERS.test(argument);
