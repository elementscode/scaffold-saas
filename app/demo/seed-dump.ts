/*
 * Reads what `elements db dump -- --data-only --column-inserts` prints:
 * the rows of some tables as insert statements. The demo migration is made
 * from these rows, and each value has to be seen on its own to be changed,
 * so the statements are read into tables of values and not kept as text.
 *
 * A value stays the way pg_dump wrote it, as SQL: 'text' with each quote
 * doubled, 42, true, NULL.
 */

/** The rows of one table of a dump. */
export interface DumpTable {
  /** The table with its schema, as Postgres stores the names: "billing.payments". */
  name: string;

  /** The columns as pg_dump wrote them. A name that is an SQL word is in double quotes. */
  columns: string[];

  /** True when pg_dump wrote "OVERRIDING SYSTEM VALUE", which a table with an identity column needs. */
  overriding: boolean;

  /** One list of SQL values for each row, in the order of the columns. */
  rows: string[][];
}

/** A dump: its tables in the order pg_dump wrote them, and the calls that move each sequence past its rows. */
export interface Dump {
  tables: DumpTable[];
  sequences: string[];
}

/* The index after the SQL string that starts at a quote: its closing quote is one not followed by another. */
function endOfString(sql: string, from: number): number {
  let at = from + 1;

  while (at < sql.length) {
    if (sql[at] !== "'") {
      at += 1;
    }
    else if (sql[at + 1] === "'") {
      at += 2;
    }
    else {
      return at + 1;
    }
  }

  throw new Error("The dump ends inside a string.");
}

/* The index of the semicolon that ends the statement starting at an index. One inside a string does not. */
function endOfStatement(sql: string, from: number): number {
  let at = from;

  while (at < sql.length && sql[at] !== ";") {
    at = sql[at] === "'" ? endOfString(sql, at) : at + 1;
  }

  return at;
}

/* The rows of the part of an insert statement after VALUES: "(1, 'a'), (2, 'b')". */
function rowsOf(values: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let at = 0;

  while (at < values.length) {
    const character = values[at];

    if (character === "'") {
      const end = endOfString(values, at);

      row.push(values.slice(at, end));
      at = end;
    }
    else if (character === ")") {
      rows.push(row);
      row = [];
      at += 1;
    }
    else if (character === "(" || character === "," || /\s/.test(character)) {
      at += 1;
    }
    else {
      // A number, true, false or NULL: it runs to the next comma or bracket.
      let end = at;

      while (values[end] !== "," && values[end] !== ")") {
        end += 1;
      }

      row.push(values.slice(at, end).trim());
      at = end;
    }
  }

  return rows;
}

/**
 * The tables and sequence calls of a dump. Comments, pg_dump's session
 * settings and its psql commands are left out: a setting such as an empty
 * search path would stay in force for the migrations that run after this
 * one. A comment is looked for only between statements, so a line of a
 * stored text that starts with two dashes is kept.
 */
export function parseDump(sql: string): Dump {
  const tables = new Map<string, DumpTable>();
  const sequences: string[] = [];
  let at = 0;

  while (at < sql.length) {
    if (/\s/.test(sql[at])) {
      at += 1;

      continue;
    }

    if (sql.startsWith("--", at) || sql[at] === "\\") {
      const end = sql.indexOf("\n", at);

      at = end < 0 ? sql.length : end + 1;

      continue;
    }

    const end = endOfStatement(sql, at);
    const statement = sql.slice(at, end);
    const insert = /^INSERT INTO (\S+) \((.*?)\) (OVERRIDING SYSTEM VALUE )?VALUES/.exec(statement);

    at = end + 1;

    if (insert) {
      const table = tables.get(insert[1]) ?? {
        name: insert[1],
        columns: insert[2].split(", "),
        overriding: insert[3] !== undefined,
        rows: [],
      };

      table.rows.push(...rowsOf(statement.slice(insert[0].length)));
      tables.set(table.name, table);
    }
    else if (statement.startsWith("SELECT pg_catalog.setval(")) {
      sequences.push(`${statement};`);
    }
  }

  return { tables: [...tables.values()], sequences };
}

/** The text of an SQL string value, or null for NULL. */
export function textOf(value: string): string | null {
  if (value === "NULL") {
    return null;
  }

  return value.startsWith("'") ? value.slice(1, -1).replaceAll("''", "'") : value;
}

/** A column's name without the double quotes pg_dump puts around an SQL word. */
export function plainName(column: string): string {
  return column.replaceAll('"', "");
}

/** The value of a row in a column, as SQL. */
export function valueOf(table: DumpTable, row: string[], column: string): string {
  const index = table.columns.findIndex((each) => plainName(each) === column);

  if (index < 0) {
    throw new Error(`The table ${table.name} has no column ${column}.`);
  }

  return row[index];
}
