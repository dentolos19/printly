/** Keeps the named search parameters that hold text, such as `post` in `/community?post=<id>`. */
export const textSearch =
  <Name extends string>(...names: Name[]) =>
  (search: Record<string, unknown>) =>
    Object.fromEntries(names.flatMap((name) => (typeof search[name] === "string" ? [[name, search[name]]] : []))) as {
      [Key in Name]?: string;
    };
