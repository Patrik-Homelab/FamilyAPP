/*eslint-disable @typescript-eslint/no-explicit-any*/

import { Kysely } from 'kysely';

export const up = async (conn: Kysely<any>) => {
    await conn.schema
        .alterTable('present')
        .addColumn('created_by', 'integer', (col) => col.references('user.id'))
        .execute();
};

export const down = async (conn: Kysely<any>) => {
    await conn.schema.alterTable('present').dropColumn('created_by').execute();
};
