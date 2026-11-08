import { pool } from './config.js';
export const initDB = async () => {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS requests (
                req_id CHAR(10) PRIMARY KEY NOT NULL,
                user_id CHAR(33),
                display_name VARCHAR(25),
                first_name VARCHAR(25) NOT NULL,
                last_name VARCHAR(25) NOT NULL,
                phone CHAR(10) NOT NULL,
                location TEXT NOT NULL,
                details TEXT NOT NULL,
                incident_date DATE NOT NULL,
                incident_time TIME NOT NULL,
                latitude DECIMAL(10, 8),
                longitude DECIMAL(11, 8),
                channel CHAR(4) DEFAULT 'LINE' NOT NULL,
                topic_id INTEGER NOT NULL REFERENCES topics(topic_id) ON DELETE RESTRICT,
                req_st_id INTEGER DEFAULT 1 NOT NULL REFERENCES request_status(req_st_id) ON DELETE RESTRICT,
                parent_req_id CHAR(10) REFERENCES requests(req_id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL,
                updated_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS request_tasks (
                req_id CHAR(10) PRIMARY KEY NOT NULL REFERENCES requests(req_id) ON DELETE CASCADE,
                assigned_to INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
                submission_note TEXT,
                rework_note TEXT,
                assigned_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok'),
                submitted_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok'),
                reworked_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok'),
                completed_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok')
            );
            CREATE INDEX IF NOT EXISTS idx_request_tasks_assigned_to ON request_tasks(assigned_to);
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS request_ai_audits (
                req_id CHAR(10) PRIMARY KEY NOT NULL REFERENCES requests(req_id) ON DELETE CASCADE,
                ai_confidence DECIMAL(3, 2),
                ai_reason TEXT,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS request_images (
                req_img_id SERIAL PRIMARY KEY NOT NULL,
                req_id CHAR(10) NOT NULL REFERENCES requests(req_id) ON DELETE CASCADE,
                image_data TEXT NOT NULL,
                image_type VARCHAR(6) DEFAULT 'BEFORE' NOT NULL,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS topics (
                topic_id SERIAL PRIMARY KEY NOT NULL,
                topic_sort INT UNIQUE DEFAULT 1 NOT NULL,
                topic_name VARCHAR(100) UNIQUE NOT NULL,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS user_status (
                user_st_id SERIAL PRIMARY KEY NOT NULL,
                user_st_sort INT UNIQUE DEFAULT 1 NOT NULL,
                user_st_name VARCHAR(20) UNIQUE NOT NULL,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                user_id SERIAL PRIMARY KEY NOT NULL,
                first_name VARCHAR(25) NOT NULL,
                last_name VARCHAR(25) NOT NULL,
                username VARCHAR(25) UNIQUE NOT NULL,
                password VARCHAR(60) NOT NULL,
                role_id INTEGER NOT NULL REFERENCES roles(role_id) ON DELETE RESTRICT,
                user_st_id INTEGER DEFAULT 1 NOT NULL REFERENCES user_status(user_st_id) ON DELETE RESTRICT,
                line_user_id CHAR(33) UNIQUE,
                line_display_name VARCHAR(25),
                line_picture_url TEXT,
                created_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL,
                last_login TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok')
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS roles (
                role_id SERIAL PRIMARY KEY NOT NULL,
                role_sort INT UNIQUE DEFAULT 1 NOT NULL,
                role_name VARCHAR(50) UNIQUE NOT NULL,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS request_status (
                req_st_id SERIAL PRIMARY KEY NOT NULL,
                req_st_sort INT UNIQUE DEFAULT 1 NOT NULL,
                req_st_name VARCHAR(50) UNIQUE NOT NULL,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS permissions (
                perm_id SERIAL PRIMARY KEY NOT NULL,
                perm_key VARCHAR(50) UNIQUE NOT NULL,
                perm_name VARCHAR(100) NOT NULL,
                perm_group VARCHAR(50) NOT NULL,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS role_permissions (
                role_id INTEGER NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
                perm_id INTEGER NOT NULL REFERENCES permissions(perm_id) ON DELETE CASCADE,
                PRIMARY KEY (role_id, perm_id)
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS ratings (
                req_id CHAR(10) PRIMARY KEY NOT NULL REFERENCES requests(req_id) ON DELETE CASCADE,
                rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
                review TEXT,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS request_logs (
                log_id SERIAL PRIMARY KEY NOT NULL,
                req_id CHAR(10) NOT NULL REFERENCES requests(req_id) ON DELETE CASCADE,
                action_type VARCHAR(15) NOT NULL CHECK (action_type IN (
                    'CREATED', 'ASSIGN', 'SUBMIT', 'REWORK', 'APPROVE', 'MERGE', 'SPLIT', 'CANCEL', 'RATING'
                )),
                from_st_id INTEGER REFERENCES request_status(req_st_id) ON DELETE SET NULL,
                to_st_id INTEGER REFERENCES request_status(req_st_id) ON DELETE SET NULL,
                assigned_to INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
                actor_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
                note TEXT,
                created_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_request_logs_lookup ON request_logs(req_id, created_at ASC);
        `);

        const rolesValues = [
            [1, 1, 'ผู้ดูแลระบบ'],
            [2, 2, 'หัวหน้า'],
            [3, 3, 'ธุรการส่วนกลาง'],
            [4, 4, 'เจ้าหน้าที่']
        ];
        for (const [id, sort, name] of rolesValues) {
            await pool.query(
                `INSERT INTO roles (role_id, role_sort, role_name) VALUES ($1, $2, $3) ON CONFLICT (role_id) DO NOTHING`,
                [id, sort, name]
            );
        }

        const userStatusValues = [
            [1, 1, 'ปกติ'],
            [2, 2, 'ระงับ'],
            [3, 3, 'ปิดใช้งาน']
        ];
        for (const [id, sort, name] of userStatusValues) {
            await pool.query(
                `INSERT INTO user_status (user_st_id, user_st_sort, user_st_name) VALUES ($1, $2, $3) ON CONFLICT (user_st_id) DO NOTHING`,
                [id, sort, name]
            );
        }

        await pool.query(`
            CREATE TABLE IF NOT EXISTS system_settings (
                setting_key VARCHAR(50) PRIMARY KEY NOT NULL,
                setting_value BOOLEAN NOT NULL,
                updated_at TIMESTAMP DEFAULT (NOW() AT TIME ZONE 'Asia/Bangkok') NOT NULL
            );
        `);

        await pool.query(`INSERT INTO system_settings (setting_key, setting_value) VALUES ('ai_enabled', true) ON CONFLICT (setting_key) DO NOTHING`);

        const statusValues = [
            [1, 'รอรับเรื่อง', 1],
            [2, 'รอตรวจสอบ', 2],
            [3, 'กำลังดำเนินการ', 3],
            [4, 'รอตรวจรับงาน', 4],
            [5, 'เสร็จสิ้น', 5],
            [6, 'แก้ไข', 6],
            [7, 'ยกเลิก', 7]
        ];

        for (const val of statusValues) {
            await pool.query(`INSERT INTO request_status (req_st_id, req_st_name, req_st_sort) 
                             VALUES ($1, $2, $3) 
                             ON CONFLICT (req_st_id) DO UPDATE SET req_st_name = EXCLUDED.req_st_name, req_st_sort = EXCLUDED.req_st_sort`, val);
        }

        const topicCountResult = await pool.query(`SELECT COUNT(*) FROM topics`);
        if (parseInt(topicCountResult.rows[0].count) === 0) {
            const defaultTopics = [
                [1, 1, 'ไฟฟ้าส่องสว่างดับ'],
                [2, 2, 'ท่อประปาแตก/รั่ว'],
                [3, 3, 'น้ำท่วม/ขัง'],
                [4, 4, 'ถนนชำรุด'],
                [5, 5, 'เสียงดังรบกวน'],
                [6, 6, 'ฝุ่นละออง'],
                [7, 7, 'ไฟไหม้'],
                [8, 8, 'ขยะมูลฝอย/สิ่งปฏิกูล']
            ];
            for (const [id, sort, name] of defaultTopics) {
                await pool.query(
                    `INSERT INTO topics (topic_id, topic_sort, topic_name) 
                     VALUES ($1, $2, $3) 
                     ON CONFLICT DO NOTHING`,
                    [id, sort, name]
                );
            }
            await pool.query(`SELECT setval('topics_topic_id_seq', (SELECT COALESCE(MAX(topic_id), 1) FROM topics), true)`);
        }

        const permissionValues = [
            [1, 'DASHBOARD_VIEW', 'ดูหน้าแดชบอร์ด', 'แดชบอร์ด'],
            [2, 'REQUESTS_VIEW', 'ดูรายการแจ้งเรื่อง', 'คำร้อง'],
            [3, 'REQUESTS_MANAGE', 'มอบหมายเจ้าหน้าที่', 'คำร้อง'],
            [4, 'TASKS_VIEW', 'ดูงานที่ได้รับมอบหมาย', 'งานช่าง'],
            [5, 'TASKS_MANAGE', 'ส่งมอบงาน', 'งานช่าง'],
            [6, 'MANAGER_VIEW', 'ดูงานที่รอตรวจรับ', 'งานหัวหน้า'],
            [7, 'MANAGER_MANAGE', 'อนุมัติปิดงาน/ส่งกลับแก้ไข', 'งานหัวหน้า'],
            [8, 'TOPICS_VIEW', 'ดูรายการหัวข้อ', 'หัวข้อ'],
            [9, 'TOPICS_MANAGE', 'จัดการหัวข้อ (เพิ่ม/ลบ/แก้ไข)', 'หัวข้อ'],
            [10, 'USERS_VIEW', 'ดูรายชื่อผู้ใช้', 'ผู้ใช้งาน'],
            [11, 'USERS_MANAGE', 'จัดการผู้ใช้ (เพิ่ม/ลบ/แก้ไข)', 'ผู้ใช้งาน'],
            [12, 'PERMISSIONS_VIEW', 'ดูหน้าจัดการสิทธิ์', 'ระบบ'],
            [13, 'PERMISSIONS_MANAGE', 'แก้ไขสิทธิ์การใช้งาน', 'ระบบ'],
            [14, 'AI_CONTROL', 'เปิด/ปิดการใช้งาน AI', 'ระบบ']
        ];

        for (const val of permissionValues) {
            await pool.query(`INSERT INTO permissions (perm_id, perm_key, perm_name, perm_group) 
                             VALUES ($1, $2, $3, $4) 
                             ON CONFLICT (perm_id) DO UPDATE SET perm_key = EXCLUDED.perm_key, perm_name = EXCLUDED.perm_name, perm_group = EXCLUDED.perm_group`, val);
        }
        await pool.query(`SELECT setval('permissions_perm_id_seq', (SELECT MAX(perm_id) FROM permissions), true)`);

        // Admin (Role = 1)
        const adminPerms = await pool.query(`SELECT perm_id FROM permissions`);
        for (const row of adminPerms.rows) {
            await pool.query(`INSERT INTO role_permissions (role_id, perm_id) VALUES (1, $1) ON CONFLICT DO NOTHING`, [row.perm_id]);
        }

        // Manager (Role = 2)
        const managerPerms = await pool.query(`SELECT perm_id FROM permissions WHERE perm_key IN ('DASHBOARD_VIEW', 'MANAGER_VIEW', 'MANAGER_MANAGE')`);
        for (const row of managerPerms.rows) {
            await pool.query(`INSERT INTO role_permissions (role_id, perm_id) VALUES (2, $1) ON CONFLICT DO NOTHING`, [row.perm_id]);
        }

        // Operator (Role = 3)
        const operatorPerms = await pool.query(`SELECT perm_id FROM permissions WHERE perm_key IN ('REQUESTS_VIEW', 'REQUESTS_MANAGE')`);
        for (const row of operatorPerms.rows) {
            await pool.query(`INSERT INTO role_permissions (role_id, perm_id) VALUES (3, $1) ON CONFLICT DO NOTHING`, [row.perm_id]);
        }

        // Staff (Role = 4)
        const staffPerms = await pool.query(`SELECT perm_id FROM permissions WHERE perm_key IN ('TASKS_VIEW', 'TASKS_MANAGE')`);
        for (const row of staffPerms.rows) {
            await pool.query(`INSERT INTO role_permissions (role_id, perm_id) VALUES (4, $1) ON CONFLICT DO NOTHING`, [row.perm_id]);
        }

        console.log('✅ Database schema and default records initialized successfully');

    } catch (err) {
        console.error('❌ Database initialization error:', err);
    }
};

