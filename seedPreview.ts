/* eslint-disable no-console */

import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config();

async function seed() {
    const conn = await mysql.createConnection({
        host: process.env.DATABASE_IP || '127.0.0.1',
        port: Number(process.env.DATABASE_PORT || 3306),
        user: process.env.DATABASE_USER,
        password: process.env.DATABASE_PASSWORD,
        database: process.env.DATABASE_NAME
    });

    try {
        const [existingUsers] = await conn.query<mysql.RowDataPacket[]>(
            'SELECT COUNT(*) AS cnt FROM `user`'
        );
        if (existingUsers[0].cnt > 0) {
            console.log('Preview seed already applied (users exist), skipping.');
            return;
        }

        const rounds = Number(process.env.HASH_ROUNDS || 10);
        const adminPass = await bcrypt.hash('preview-admin', rounds);
        const demoPass = await bcrypt.hash('preview-demo', rounds);

        const [famRes] = await conn.query<mysql.ResultSetHeader>(
            'INSERT INTO `family` (`uuid`, `name`, `join_code`, `allow_join_code`) VALUES (?, ?, ?, ?)',
            [crypto.randomUUID(), 'Preview Family', 'PREVIEW1', 1]
        );
        const familyId = famRes.insertId;

        const [adminRes] = await conn.query<mysql.ResultSetHeader>(
            'INSERT INTO `user` (`username`, `firstname`, `lastname`, `password`, `family_id`) VALUES (?, ?, ?, ?, ?)',
            ['admin', 'Preview', 'Admin', adminPass, familyId]
        );
        const adminId = adminRes.insertId;

        const [demoRes] = await conn.query<mysql.ResultSetHeader>(
            'INSERT INTO `user` (`username`, `firstname`, `lastname`, `password`, `family_id`) VALUES (?, ?, ?, ?, ?)',
            ['demo', 'Demo', 'Member', demoPass, familyId]
        );
        const demoId = demoRes.insertId;

        const [adminGrpRes] = await conn.query<mysql.ResultSetHeader>(
            'INSERT INTO `group` (`name`, `bg_color`, `text_color`, `family_id`) VALUES (?, ?, ?, ?)',
            ['Admin', '#ef4444', '#ffffff', familyId]
        );
        const adminGroupId = adminGrpRes.insertId;

        const [memberGrpRes] = await conn.query<mysql.ResultSetHeader>(
            'INSERT INTO `group` (`name`, `bg_color`, `text_color`, `family_id`) VALUES (?, ?, ?, ?)',
            ['Member', '#3b82f6', '#ffffff', familyId]
        );
        const memberGroupId = memberGrpRes.insertId;

        await conn.query(
            'UPDATE `family` SET `owner_user_id` = ?, `default_group_id` = ? WHERE `id` = ?',
            [adminId, memberGroupId, familyId]
        );

        await conn.query(
            'INSERT INTO `user_group` (`user_id`, `group_id`) VALUES (?, ?), (?, ?)',
            [adminId, adminGroupId, demoId, memberGroupId]
        );

        for (const perm of ['admin.users', 'admin.groups', 'admin.family', 'admin.ha']) {
            await conn.query(
                'INSERT INTO `group_permissions` (`group_id`, `permission`) VALUES (?, ?)',
                [adminGroupId, perm]
            );
        }

        // Sample calendar events
        await conn.query(
            'INSERT INTO `calendar` (`user_id`, `from`, `to`, `name`, `description`, `full_day`, `family_id`) VALUES (?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?)',
            [
                adminId,
                '2026-12-01 18:00:00',
                '2026-12-01 20:00:00',
                'Family Dinner',
                'Sample preview calendar event',
                0,
                familyId,
                demoId,
                '2026-12-05 00:00:00',
                '2026-12-06 23:59:59',
                'Weekend Trip',
                'Full-day preview event',
                1,
                familyId
            ]
        );

        // Sample debts
        await conn.query(
            'INSERT INTO `debt` (`who`, `whom`, `price`, `family_id`) VALUES (?, ?, ?, ?), (?, ?, ?, ?)',
            [
                demoId,
                adminId,
                '250.00000',
                familyId,
                adminId,
                demoId,
                '120.50000',
                familyId
            ]
        );

        // Sample presents
        await conn.query(
            'INSERT INTO `present` (`user_id`, `name`, `description`, `link`, `price`, `reserved_id`, `state`, `bought`, `family_id`, `created_by`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                adminId,
                'Mechanical Keyboard',
                'Sample wishlist item',
                'https://example.com/keyboard',
                '2490.00000',
                demoId,
                1,
                0,
                familyId,
                adminId,
                demoId,
                'Coffee Grinder',
                'Manual burr grinder',
                'https://example.com/grinder',
                '1590.00000',
                null,
                0,
                0,
                familyId,
                demoId
            ]
        );

        // Sample shopping list
        await conn.query(
            'INSERT INTO `shoppinglist` (`name`, `count`, `user_id`, `family_id`) VALUES (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?)',
            [
                'Coffee Beans',
                2,
                adminId,
                familyId,
                'Milk',
                3,
                demoId,
                familyId,
                'Bread',
                1,
                adminId,
                familyId
            ]
        );

        // Sample timetable entries
        await conn.query(
            'INSERT INTO `timetable_entry` (`user_id`, `day`, `start_min`, `end_min`, `title`, `type`, `subject`, `room`) VALUES (?, ?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?, ?)',
            [
                adminId,
                1,
                480,
                570,
                'Mathematics',
                'lecture',
                'MATH101',
                'A101',
                adminId,
                2,
                600,
                690,
                'Physics',
                'lab',
                'PHYS102',
                'B204'
            ]
        );

        console.log(
            'FamilyAPP preview seed applied (users: admin / preview-admin, demo / preview-demo).'
        );
    } finally {
        await conn.end();
    }
}

seed().catch((err) => {
    console.error('Preview seed failed:', err);
    process.exit(1);
});
