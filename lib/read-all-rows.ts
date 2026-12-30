type RowResult<Row> = {
  data: Row[] | null;
  error: { message: string } | null;
  count: number | null;
};

const pageSize = 500;

export async function readAllRows<Row>(
  request: (from: number, to: number) => PromiseLike<RowResult<Row>>,
): Promise<{ data: Row[]; error: null } | { data: null; error: { message: string } }> {
  const rows: Row[] = [];

  for (;;) {
    const { data, error, count } = await request(rows.length, rows.length + pageSize - 1);
    if (error) return { data: null, error };
    if (!data?.length) break;
    rows.push(...data);
    if (count === null ? data.length < pageSize : rows.length >= count) break;
  }

  return { data: rows, error: null };
}
