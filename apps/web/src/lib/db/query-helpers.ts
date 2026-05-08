type QueryWithAll<T> = {
  all: () => T[] | Promise<T[]>;
};

type QueryWithGet<T> = {
  get: () => T | null | undefined | Promise<T | null | undefined>;
};

function hasAll<T>(query: unknown): query is QueryWithAll<T> {
  return typeof query === "object" && query !== null && "all" in query;
}

function hasGet<T>(query: unknown): query is QueryWithGet<T> {
  return typeof query === "object" && query !== null && "get" in query;
}

export async function queryAll<T>(query: Promise<T[]> | QueryWithAll<T> | T[]): Promise<T[]> {
  if (hasAll<T>(query)) return await query.all();
  return await query;
}

export async function queryFirst<T>(
  query: Promise<T[]> | QueryWithGet<T> | T[],
): Promise<T | null> {
  if (hasGet<T>(query)) return (await query.get()) ?? null;
  const rows = await query;
  return rows[0] ?? null;
}
