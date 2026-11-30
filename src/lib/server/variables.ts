import type { DB } from '$/types/database';
import { building } from '$app/environment';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { JWTCookies } from './cookies/main';
import { Kysely, MysqlDialect } from 'kysely';
import { createPool } from 'mysql2';
import webPush from 'web-push';

export const jwt = new JWTCookies(building ? '' : (env.JWT_SECRET ?? ''));

const parsedDbPort =
    !building && env.DATABASE_PORT ? Number.parseInt(env.DATABASE_PORT, 10) : 3306;

const dialect = new MysqlDialect({
    pool: createPool({
        host: building ? 'localhost' : env.DATABASE_IP,
        port: Number.isNaN(parsedDbPort) ? 3306 : parsedDbPort,
        user: building ? '' : env.DATABASE_USER,
        password: building ? '' : env.DATABASE_PASSWORD,
        database: building ? '' : env.DATABASE_NAME
    })
});

export const conn = new Kysely<DB>({
    dialect
});

export const VAPI = {
    publicKey: building ? '' : (publicEnv.PUBLIC_VAPI_KEY ?? ''),
    privateKey: building ? '' : (env.PRIVATE_VAPI_KEY ?? '')
};

export const isVapidConfigured = Boolean(
    !building && VAPI.publicKey.trim() && VAPI.privateKey.trim()
);

if (isVapidConfigured) {
    webPush.setVapidDetails('mailto:ja@patrick115.eu', VAPI.publicKey, VAPI.privateKey);
}

export const VERSION = process.env.npm_package_version;
