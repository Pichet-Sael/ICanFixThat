import type { Request, Response } from 'express';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { pool, client, JWT_SECRET } from '../config.js';
import { verifyToken, checkPermission } from '../middleware.js';
import { requestFlex, statusUpdateFlex, ratingFlex, staffTaskAssignedFlex, staffTaskReworkFlex } from '../utils/flexMessage.js';
import { logActivity } from '../utils/auditLogger.js';

const router = Router();

// Endpoint ส่ง API Keys ให้ Web (.env)
router.get('/config', (_req: Request, res: Response) => {
    res.json({
        googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
        liffId_request: process.env.REQUEST_LIFF_ID || '',
        liffId_tracking: process.env.TRACKING_LIFF_ID || '',
        liffId_staff: process.env.STAFF_LIFF_ID || '',
    });
});

// Endpoint ดึงหัวข้อปัญหา
router.get('/topics', async (req: Request, res: Response) => {
    const page = req.query.page ? parseInt(req.query.page as string) : null;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : null;

    try {
        if (page && limit) {
            const offset = (page - 1) * limit;
            const countResult = await pool.query('SELECT COUNT(*) FROM topics');
            const total = parseInt(countResult.rows[0].count);
            const result = await pool.query(
                `SELECT topic_id, topic_sort, topic_name, TO_CHAR(created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at 
                 FROM topics ORDER BY topic_sort ASC, topic_id ASC LIMIT $1 OFFSET $2`,
                [limit, offset]
            );
            res.json({ data: result.rows, total });
        } else {
            const result = await pool.query(
                `SELECT topic_id, topic_sort, topic_name, TO_CHAR(created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at 
                 FROM topics ORDER BY topic_sort ASC, topic_id ASC`
            );
            res.json(result.rows);
        }
    } catch (err) {
        console.error('❌ DB Select Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงสถานะคำร้องทั้งหมด
router.get('/request-status', async (_req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT req_st_id, req_st_name, req_st_sort FROM request_status ORDER BY req_st_sort ASC, req_st_id ASC`
        );
        res.json(result.rows);
    } catch (err) {
        console.error('❌ DB Select Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงการตั้งค่าระบบ
router.get('/system-settings', async (_req: Request, res: Response) => {
    try {
        const result = await pool.query(`SELECT setting_key, setting_value FROM system_settings`);
        const settings = result.rows.reduce((acc: any, row: any) => {
            acc[row.setting_key] = Boolean(row.setting_value);
            return acc;
        }, {});
        res.json(settings);
    } catch (err) {
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint อัปเดตการตั้งค่าระบบ (Admin Only)
router.post('/system-settings', verifyToken, async (req: Request, res: Response) => {
    try {
        const hasPerm = await pool.query(
            `SELECT 1 FROM role_permissions rp 
             JOIN permissions p ON rp.perm_id = p.perm_id 
             WHERE rp.role_id = $1 AND p.perm_key = 'AI_CONTROL'`,
            [(req as any).user.roleId]
        );

        if (hasPerm.rows.length === 0) {
            return res.status(403).json({ status: 'error', message: 'Unauthorized: Missing AI_CONTROL permission' });
        }

        const { key, value } = req.body;
        await pool.query(
            `INSERT INTO system_settings (setting_key, setting_value, updated_at) 
             VALUES ($1, $2, NOW() AT TIME ZONE 'Asia/Bangkok') 
             ON CONFLICT (setting_key) DO UPDATE SET setting_value = $2, updated_at = EXCLUDED.updated_at`,
            [key, Boolean(value)]
        );
        res.json({ status: 'success', message: 'อัปเดตการตั้งค่าระบบ AI เรียบร้อยแล้ว' });
    } catch (err) {
        console.error('❌ Update Settings Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

const generateRandomRequestId = (channel: 'LINE' | 'CALL'): string => {
    const prefix = channel === 'CALL' ? 'C' : 'L';
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Bangkok',
        year: '2-digit',
        month: '2-digit'
    });
    const parts = formatter.formatToParts(now);
    const yy = parts.find(p => p.type === 'year')?.value || '26';
    const mm = parts.find(p => p.type === 'month')?.value || '01';
    const yymm = `${yy}${mm}`;

    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let randomStr = '';
    for (let i = 0; i < 4; i++) {
        randomStr += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    return `${prefix}${yymm}-${randomStr}`;
};

// Endpoint รับข้อมูลการแจ้งเรื่อง (LIFF)
router.post('/liff/request', async (req: Request, res: Response) => {
    const { userId, displayName, firstName, lastName, phone, location, topic, details, incidentDate, incidentTime, lat, lng, imageDatas } = req.body;

    try {
        if (!phone || !/^(0[689]\d{8}|0[2-57]\d{7})$/.test(String(phone).trim())) {
            return res.status(400).json({ status: 'error', message: 'เบอร์โทรศัพท์ไม่ถูกต้อง กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้อง' });
        }

        const topicResult = await pool.query(`SELECT topic_id FROM topics WHERE topic_name = $1`, [topic]);
        if (topicResult.rows.length === 0) return res.status(400).json({ status: 'error', message: 'Invalid Topic' });
        const topic_id = topicResult.rows[0].topic_id;

        if (imageDatas && Array.isArray(imageDatas)) {
            if (imageDatas.length > 3) {
                return res.status(400).json({ status: 'error', message: 'สามารถแนบรูปภาพได้สูงสุด 3 รูปเท่านั้น' });
            }
            for (const img of imageDatas) {
                if (typeof img === 'string' && img.length > 7 * 1024 * 1024) {
                    return res.status(400).json({ status: 'error', message: 'รูปภาพแต่ละรูปต้องมีขนาดไม่เกิน 5 MB' });
                }
            }
        }

        let parent_req_id = null;
        let is_duplicate = false;
        let ai_reason: string | null = null;
        let ai_confidence: number | null = null;
        let ai_model: string | null = null;

        const aiSetting = await pool.query(`SELECT setting_value FROM system_settings WHERE setting_key = 'ai_enabled'`);
        const isAIEnabled = aiSetting.rows.length > 0 ? Boolean(aiSetting.rows[0].setting_value) : true;

        // หาเรื่องพิกัดใกล้กัน 500 เมตร หัวข้อเดียวกัน เวลา 6 ชั่วโมงล่าสุด
        const potentialDuplicates = await pool.query(
            `SELECT req_id, details FROM requests 
            WHERE topic_id = $1 
            AND req_st_id NOT IN (5, 7)
            AND latitude IS NOT NULL AND longitude IS NOT NULL
            AND created_at >= (NOW() AT TIME ZONE 'Asia/Bangkok') - INTERVAL '6 hours'
            AND (
                6371 * acos(
                    LEAST(1.0, GREATEST(-1.0, 
                        cos(radians($2)) * cos(radians(latitude)) * 
                        cos(radians(longitude) - radians($3)) + 
                        sin(radians($2)) * sin(radians(latitude))
                    ))
                )
            ) <= 0.5
            ORDER BY created_at DESC
            LIMIT 10`,
            [topic_id, lat, lng]
        );

        if (potentialDuplicates.rows.length > 0) {
            if (isAIEnabled) {
                const { checkDuplicateWithAI } = await import('../utils/ai.js');

                const candidates = await Promise.all(potentialDuplicates.rows.map(async (r) => {
                    const imgResult = await pool.query(`SELECT image_data FROM request_images WHERE req_id = $1 LIMIT 1`, [r.req_id]);
                    return {
                        req_id: r.req_id,
                        details: r.details,
                        images: imgResult.rows.map(img => img.image_data)
                    };
                }));

                const aiResult = await checkDuplicateWithAI(
                    { details, images: imageDatas || [] },
                    candidates
                );

                if (aiResult.isDuplicate && aiResult.originalId) {
                    is_duplicate = true;
                    const rootCheck = await pool.query(
                        `WITH RECURSIVE parent_chain AS (
                            SELECT req_id, parent_req_id FROM requests WHERE req_id = $1
                            UNION ALL
                            SELECT r.req_id, r.parent_req_id 
                            FROM requests r 
                            JOIN parent_chain pc ON r.req_id = pc.parent_req_id
                        )
                        SELECT req_id FROM parent_chain WHERE parent_req_id IS NULL LIMIT 1`,
                        [aiResult.originalId]
                    );
                    parent_req_id = rootCheck.rows.length > 0 && rootCheck.rows[0].req_id
                        ? rootCheck.rows[0].req_id
                        : aiResult.originalId;
                }
                ai_reason = aiResult.reason;
                ai_confidence = aiResult.confidenceScore;
                ai_model = aiResult.usedModel;
            } else {
                is_duplicate = true;
                const chosenId = potentialDuplicates.rows[0].req_id;
                const rootCheck = await pool.query(
                    `WITH RECURSIVE parent_chain AS (
                        SELECT req_id, parent_req_id FROM requests WHERE req_id = $1
                        UNION ALL
                        SELECT r.req_id, r.parent_req_id 
                        FROM requests r 
                        JOIN parent_chain pc ON r.req_id = pc.parent_req_id
                    )
                    SELECT req_id FROM parent_chain WHERE parent_req_id IS NULL LIMIT 1`,
                    [chosenId]
                );
                parent_req_id = rootCheck.rows.length > 0 && rootCheck.rows[0].req_id
                    ? rootCheck.rows[0].req_id
                    : chosenId;
                ai_reason = null;
                ai_confidence = null;
            }
        } else {
            ai_reason = isAIEnabled
                ? "ระบบตรวจสอบเบื้องต้นแล้ว ไม่พบเรื่องร้องเรียนที่ซ้ำซ้อนในพิกัดและเวลาใกล้เคียง"
                : null;
            ai_confidence = isAIEnabled ? 1.0 : null;
        }

        const dbClient = await pool.connect();
        try {
            await dbClient.query('BEGIN');

            const pendingStatusId = 1;
            const verificationStatusId = 2;

            let initialStatusId = pendingStatusId;
            let initialAssignedTo: number | null = null;
            if (is_duplicate) {
                if (!isAIEnabled || (ai_confidence !== null && ai_confidence < 0.8)) {
                    initialStatusId = verificationStatusId;
                } else {
                    const parentResult = await dbClient.query(`SELECT req.req_st_id, rt.assigned_to FROM requests req LEFT JOIN request_tasks rt ON req.req_id = rt.req_id WHERE req.req_id = $1`, [parent_req_id]);
                    if (parentResult.rows.length > 0) {
                        initialStatusId = parentResult.rows[0].req_st_id;
                        initialAssignedTo = parentResult.rows[0].assigned_to;
                    } else {
                        initialStatusId = pendingStatusId;
                    }
                }
            }

            let req_id = '';
            let inserted = false;
            let attempts = 0;
            while (!inserted && attempts < 5) {
                attempts++;
                req_id = generateRandomRequestId('LINE');
                try {
                    await dbClient.query(
                        `INSERT INTO requests 
                        (req_id, channel, user_id, display_name, first_name, last_name, phone, location, topic_id, details, incident_date, incident_time, latitude, longitude, req_st_id, parent_req_id, created_at, updated_at) 
                        VALUES ($1, 'LINE', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW() AT TIME ZONE 'Asia/Bangkok', NOW() AT TIME ZONE 'Asia/Bangkok')`,
                        [req_id, userId, displayName, firstName, lastName, phone, location, topic_id, details, incidentDate, incidentTime, lat, lng, initialStatusId, parent_req_id]
                    );
                    inserted = true;

                    if (initialAssignedTo) {
                        await dbClient.query(
                            `INSERT INTO request_tasks (req_id, assigned_to) VALUES ($1, $2)`,
                            [req_id, initialAssignedTo]
                        );
                    }

                    if (ai_confidence !== null || ai_reason !== null) {
                        await dbClient.query(
                            `INSERT INTO request_ai_audits (req_id, ai_confidence, ai_reason) VALUES ($1, $2, $3)`,
                            [req_id, ai_confidence, ai_reason]
                        );
                    }
                } catch (err: any) {
                    if (err.code === '23505' && attempts < 5) {
                        continue;
                    }
                    throw err;
                }
            }

            if (imageDatas && Array.isArray(imageDatas)) {
                for (const imageData of imageDatas) {
                    await dbClient.query(
                        `INSERT INTO request_images (req_id, image_data, image_type) VALUES ($1, $2, 'BEFORE')`,
                        [req_id, imageData]
                    );
                }
            }

            await logActivity(dbClient, {
                reqId: req_id,
                actionType: 'CREATED',
                toStatusId: initialStatusId,
                actorId: null,
                note: 'แจ้งเรื่องร้องเรียนผ่าน LINE OA'
            });

            if (is_duplicate && parent_req_id && initialStatusId !== verificationStatusId) {
                const modelSuffix = ai_model ? `[โมเดล : ${ai_model}]` : '';
                await logActivity(dbClient, {
                    reqId: req_id,
                    actionType: 'MERGE',
                    fromStatusId: 1,
                    toStatusId: initialStatusId,
                    assignedTo: null,
                    actorId: null,
                    note: `ตรวจพบความซ้ำซ้อน ${Math.round((ai_confidence || 0) * 100)}% (รวมเข้ากับเรื่องหลัก ID : ${parent_req_id}) ${modelSuffix}`
                });
            }

            await dbClient.query('COMMIT');

            try {
                const reporterName = [firstName, lastName].filter(Boolean).join(' ').trim() || displayName;
                const flexMessage = requestFlex(reporterName, topic, is_duplicate, initialStatusId, req_id);
                await client.pushMessage({ to: userId, messages: [flexMessage] });
            } catch (lineErr: any) {
                console.warn('⚠️ Could not send confirmation LINE flex message:', lineErr?.message || lineErr);
            }

            res.status(200).json({ status: 'success', req_id });
        } catch (err) {
            await dbClient.query('ROLLBACK');
            throw err;
        } finally {
            dbClient.release();
        }
    } catch (err) {
        console.error('❌ Request Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint บันทึกแจ้งเรื่องทางโทรศัพท์ (Call Center)
router.post('/core/requests/staff', verifyToken, checkPermission('REQUESTS_MANAGE'), async (req: Request, res: Response) => {
    const { firstName, lastName, phone, location, topic, details, incidentDate, incidentTime, lat, lng, imageDatas } = req.body;

    try {
        if (!phone || !/^(0[689]\d{8}|0[2-57]\d{7})$/.test(String(phone).trim())) {
            return res.status(400).json({ status: 'error', message: 'เบอร์โทรศัพท์ไม่ถูกต้อง กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้อง' });
        }

        const topicResult = await pool.query(`SELECT topic_id FROM topics WHERE topic_name = $1`, [topic]);
        if (topicResult.rows.length === 0) return res.status(400).json({ status: 'error', message: 'Invalid Topic' });
        const topic_id = topicResult.rows[0].topic_id;

        const dbClient = await pool.connect();
        try {
            await dbClient.query('BEGIN');

            const pendingStatusId = 1;

            let req_id = '';
            let inserted = false;
            let attempts = 0;
            while (!inserted && attempts < 5) {
                attempts++;
                req_id = generateRandomRequestId('CALL');
                try {
                    await dbClient.query(
                        `INSERT INTO requests 
                        (req_id, channel, user_id, display_name, first_name, last_name, phone, location, topic_id, details, incident_date, incident_time, latitude, longitude, req_st_id, created_at, updated_at) 
                        VALUES ($1, 'CALL', NULL, 'Call Center', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW() AT TIME ZONE 'Asia/Bangkok', NOW() AT TIME ZONE 'Asia/Bangkok')`,
                        [req_id, firstName, lastName, phone, location, topic_id, details, incidentDate, incidentTime, lat || null, lng || null, pendingStatusId]
                    );
                    inserted = true;
                } catch (err: any) {
                    if (err.code === '23505' && attempts < 5) {
                        continue;
                    }
                    throw err;
                }
            }

            if (imageDatas && Array.isArray(imageDatas)) {
                for (const imageData of imageDatas) {
                    await dbClient.query(
                        `INSERT INTO request_images (req_id, image_data) VALUES ($1, $2)`,
                        [req_id, imageData]
                    );
                }
            }

            await logActivity(dbClient, {
                reqId: req_id,
                actionType: 'CREATED',
                toStatusId: pendingStatusId,
                actorId: (req as any).user?.userId || (req as any).user?.user_id,
                note: `แจ้งเรื่องทางโทรศัพท์จาก คุณ${firstName} ${lastName}`
            });

            await dbClient.query('COMMIT');
            res.status(200).json({ status: 'success', req_id });
        } catch (err) {
            await dbClient.query('ROLLBACK');
            throw err;
        } finally {
            dbClient.release();
        }
    } catch (err) {
        console.error('❌ Staff Request Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงคำร้องของผู้ใช้ (LIFF)
router.get('/liff/request/:userId', async (req: Request, res: Response) => {
    const userId = req.params.userId;
    try {
        const result = await pool.query(
            `SELECT req.req_id, req.req_st_id, t.topic_name AS topic, t.topic_name AS topic_name, req.details, req.location, TO_CHAR(req.incident_date, 'YYYY-MM-DD') AS incident_date, req.incident_time, rs.req_st_name AS status, rs.req_st_name AS req_st_name, 
             rtask.submission_note,
             (SELECT note FROM request_logs WHERE req_id = req.req_id AND action_type = 'CANCEL' ORDER BY created_at DESC LIMIT 1) AS cancel_reason,
             TO_CHAR(req.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at, 
             TO_CHAR(req.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS updated_at, 
             req.first_name, req.last_name, req.phone, req.latitude, req.longitude, NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') AS full_name,
             (rt.rating IS NOT NULL) AS is_rated,
             rt.rating AS rating_score,
             rt.review AS rating_review
             FROM requests req
             LEFT JOIN topics t ON req.topic_id = t.topic_id
             LEFT JOIN request_status rs ON req.req_st_id = rs.req_st_id
             LEFT JOIN request_tasks rtask ON req.req_id = rtask.req_id
             LEFT JOIN ratings rt ON req.req_id = rt.req_id
             WHERE req.user_id = $1
             ORDER BY req.created_at DESC`,
            [userId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('❌ DB Select Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงรูปภาพของคำร้อง (LIFF)
router.get('/liff/request/:reqId/images', async (req: Request, res: Response) => {
    const reqId = req.params.reqId;
    try {
        const beforeResult = await pool.query(
            `SELECT json_agg(image_data) AS images FROM request_images WHERE req_id = $1 AND COALESCE(image_type, 'BEFORE') = 'BEFORE'`,
            [reqId]
        );
        const afterResult = await pool.query(
            `SELECT json_agg(image_data) AS images FROM request_images WHERE req_id = $1 AND image_type = 'AFTER'`,
            [reqId]
        );
        res.json({
            before_images: beforeResult.rows[0]?.images || [],
            after_images: afterResult.rows[0]?.images || []
        });
    } catch (err) {
        console.error('❌ Error fetching request images:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ผู้ใช้ยกเลิกเรื่อง (LIFF)
router.post('/liff/cancel-request', async (req: Request, res: Response) => {
    const { requestId, userId } = req.body;

    try {
        const checkResult = await pool.query(
            `SELECT req_id, req_st_id FROM requests WHERE req_id = $1 AND user_id = $2 AND req_st_id IN (1, 2)`,
            [requestId, userId]
        );

        if (checkResult.rows.length === 0) {
            return res.status(400).json({ status: 'error', message: 'ไม่สามารถยกเลิกเรื่องนี้ได้ (อาจถูกรับเรื่องไปแล้ว หรือข้อมูลไม่ถูกต้อง)' });
        }

        const fromStatus = checkResult.rows[0].req_st_id;

        await pool.query(
            `UPDATE requests SET req_st_id = 7, updated_at = NOW() AT TIME ZONE 'Asia/Bangkok' WHERE req_id = $1`,
            [requestId]
        );

        await logActivity(pool, {
            reqId: requestId,
            actionType: 'CANCEL',
            fromStatusId: fromStatus,
            toStatusId: 7,
            actorId: null,
            note: 'ผู้แจ้งยกเลิกเรื่องร้องเรียนผ่าน LINE OA'
        });

        try {
            const topicRes = await pool.query(
                `SELECT t.topic_name AS topic FROM requests req LEFT JOIN topics t ON req.topic_id = t.topic_id WHERE req.req_id = $1`,
                [requestId]
            );
            const topicName = topicRes.rows[0]?.topic || 'เรื่องร้องเรียน';
            const flexMessage = statusUpdateFlex(topicName, 7, requestId, undefined, 'ผู้แจ้งยกเลิกเรื่องร้องเรียนผ่าน LINE OA');
            await client.pushMessage({ to: userId, messages: [flexMessage] });
        } catch (lineErr: any) {
            console.warn('⚠️ Could not send cancel confirmation LINE message :', lineErr?.message || lineErr);
        }

        res.json({ status: 'success', message: 'ยกเลิกเรื่องร้องเรียนเรียบร้อยแล้ว' });
    } catch (err) {
        console.error('❌ Cancel Request Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint เช็คสถานะให้คะแนน (LIFF)
router.get('/liff/rating-check/:reqId', async (req: Request, res: Response) => {
    const reqId = req.params.reqId;
    try {
        const result = await pool.query(`SELECT rating, review FROM ratings WHERE req_id = $1`, [reqId]);
        res.json({
            isRated: result.rows.length > 0,
            rating: result.rows.length > 0 ? result.rows[0].rating : null,
            review: result.rows.length > 0 ? result.rows[0].review : null
        });
    } catch (err) {
        console.error('❌ DB Select Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ส่งคะแนน (LIFF)
router.post('/liff/submit-rating', async (req: Request, res: Response) => {
    const { userId, reqId, rating, review } = req.body;
    if (!userId || !reqId || !rating) return res.status(400).json({ status: 'error', message: 'Missing fields' });

    try {
        const result = await pool.query(
            `INSERT INTO ratings (req_id, rating, review) VALUES ($1, $2, $3) ON CONFLICT (req_id) DO NOTHING RETURNING req_id`,
            [reqId, rating, review || null]
        );
        if (result.rows.length === 0) return res.status(400).json({ status: 'error', message: 'Already Rated' });

        try {
            const flexMessage = ratingFlex(Number(rating), String(reqId));
            await client.pushMessage({ to: userId, messages: [flexMessage] });
        } catch (lineErr: any) {
            console.warn('⚠️ Could not send rating confirmation LINE flex message:', lineErr?.message || lineErr);
        }

        await logActivity(pool, {
            reqId: String(reqId),
            actionType: 'RATING',
            fromStatusId: null,
            toStatusId: null,
            actorId: null,
            note: `ประเมินความพึงพอใจผ่าน LINE OA`
        });

        res.json({ status: 'success' });
    } catch (err: any) {
        console.error('❌ Rating Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงข้อมูลผู้ใช้ปัจจุบัน
router.get('/me', verifyToken, async (req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT u.user_id, u.username, u.first_name, u.last_name, u.user_st_id, u.line_user_id, u.line_display_name, u.line_picture_url, us.user_st_name AS status_name, r.role_id, r.role_name AS role
             FROM users u
             LEFT JOIN roles r ON u.role_id = r.role_id
             LEFT JOIN user_status us ON u.user_st_id = us.user_st_id
             WHERE u.user_id = $1`,
            [(req as any).user.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'User not found' });
        }

        const user = result.rows[0];

        if (user.user_st_id !== 1) {
            return res.status(401).json({
                status: 'error',
                message: 'Unauthorized: Account is not active',
                statusName: user.status_name
            });
        }

        const perms = await pool.query(
            `SELECT p.perm_key FROM permissions p 
             JOIN role_permissions rp ON p.perm_id = rp.perm_id 
             WHERE rp.role_id = $1`,
            [user.role_id]
        );
        const permissions = perms.rows.map(r => r.perm_key);

        res.json({
            status: 'success',
            user: {
                id: user.user_id,
                username: user.username,
                firstName: user.first_name,
                lastName: user.last_name,
                roleId: user.role_id,
                role_name: user.role,
                line_user_id: user.line_user_id,
                line_display_name: user.line_display_name,
                line_picture_url: user.line_picture_url,
                permissions
            }
        });
    } catch (err) {
        console.error('❌ Get Me Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// ==========================================
// ==========================================

// Endpoint เช็คสถานะเชื่อมต่อ LINE (Staff)
router.get('/core/staff/line-status', verifyToken, async (req: Request, res: Response) => {
    const userId = (req as any).user.userId || (req as any).user.user_id;
    try {
        const result = await pool.query(`SELECT line_user_id, line_display_name, line_picture_url FROM users WHERE user_id = $1`, [userId]);
        if (result.rows.length === 0) return res.status(404).json({ status: 'error', message: 'User not found' });
        const row = result.rows[0];
        res.json({
            status: 'success',
            isConnected: Boolean(row.line_user_id),
            line_user_id: row.line_user_id,
            line_display_name: row.line_display_name,
            line_picture_url: row.line_picture_url
        });
    } catch (err) {
        console.error('❌ Line Status Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint บันทึกเชื่อมต่อ LINE (Staff)
router.post('/core/staff/line-connect', verifyToken, async (req: Request, res: Response) => {
    const userId = (req as any).user.userId || (req as any).user.user_id;
    const targetLineId = (req.body.lineUserId || req.body.line_user_id || req.body.userId || req.body.user_id || '').toString().trim();
    const rawDisplayName = req.body.displayName || req.body.display_name || '';
    const displayName = rawDisplayName ? rawDisplayName.toString().slice(0, 25) : null;
    const pictureUrl = req.body.pictureUrl || req.body.picture_url || null;

    if (!targetLineId) {
        return res.status(400).json({ status: 'error', message: 'กรุณาระบุ LINE User ID ให้ถูกต้อง' });
    }

    try {
        const duplicateCheck = await pool.query(
            `SELECT user_id FROM users WHERE line_user_id = $1 AND user_id != $2`,
            [targetLineId, userId]
        );
        if (duplicateCheck.rows.length > 0) {
            return res.status(400).json({
                status: 'error',
                message: 'บัญชี LINE นี้ถูกเชื่อมต่อกับผู้ใช้งานอื่นในระบบแล้ว'
            });
        }

        const userCheck = await pool.query(`SELECT first_name, last_name, username FROM users WHERE user_id = $1`, [userId]);
        const staffUser = userCheck.rows[0];

        await pool.query(
            `UPDATE users SET line_user_id = $1, line_display_name = $2, line_picture_url = $3 WHERE user_id = $4`,
            [targetLineId, displayName, pictureUrl, userId]
        );

        const freshUserRes = await pool.query(
            `SELECT u.user_id, u.username, u.first_name, u.last_name, u.role_id, r.role_name AS role,
                    u.line_user_id, u.line_display_name, u.line_picture_url
             FROM users u
             LEFT JOIN roles r ON u.role_id = r.role_id
             WHERE u.user_id = $1`,
            [userId]
        );
        const freshUser = freshUserRes.rows[0];

        let permissions: string[] = [];
        if (freshUser?.role_id) {
            const perms = await pool.query(
                `SELECT p.perm_key FROM permissions p 
                 JOIN role_permissions rp ON p.perm_id = rp.perm_id 
                 WHERE rp.role_id = $1`,
                [freshUser.role_id]
            );
            permissions = perms.rows.map(r => r.perm_key);
        }

        client.pushMessage({
            to: targetLineId,
            messages: [{
                type: 'text',
                text: `✅ เชื่อมต่อบัญชีสำเร็จ\n\nบัญชี LINE ของคุณถูกผูกกับเจ้าหน้าที่ ${staffUser?.first_name || ''} ${staffUser?.last_name || ''} เรียบร้อยแล้ว\n\nระบบจะส่งการแจ้งเตือนงานใหม่ให้คุณเมื่อมีการมอบหมายงาน 🔔`
            }]
        }).catch((lineErr: any) => {
            console.warn('⚠️ Could not send confirmation LINE message (User may not have added the bot yet) :', lineErr?.message || lineErr);
        });

        res.json({
            status: 'success',
            message: 'เชื่อมต่อบัญชี LINE สำหรับรับการแจ้งเตือนงานสำเร็จ',
            user: freshUser ? {
                id: freshUser.user_id,
                username: freshUser.username,
                firstName: freshUser.first_name,
                lastName: freshUser.last_name,
                roleId: freshUser.role_id,
                role_name: freshUser.role,
                line_user_id: freshUser.line_user_id,
                line_display_name: freshUser.line_display_name,
                line_picture_url: freshUser.line_picture_url,
                permissions
            } : undefined
        });
    } catch (err: any) {
        if (err.code === '23505') {
            return res.status(400).json({ status: 'error', message: 'บัญชี LINE นี้ถูกเชื่อมต่อกับผู้ใช้งานอื่นในระบบแล้ว' });
        }
        console.error('❌ Link Line Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ยกเลิกเชื่อมต่อ LINE (Staff)
router.post('/core/staff/line-disconnect', verifyToken, async (req: Request, res: Response) => {
    const userId = (req as any).user.userId || (req as any).user.user_id;
    try {
        await pool.query(`UPDATE users SET line_user_id = NULL, line_display_name = NULL, line_picture_url = NULL WHERE user_id = $1`, [userId]);
        res.json({ status: 'success', message: 'ยกเลิกการเชื่อมต่อ LINE เรียบร้อยแล้ว' });
    } catch (err) {
        console.error('❌ Unlink Line Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงคำร้องทั้งหมด (ไม่ดึงภาพ)
router.get('/core/requests', verifyToken, async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const offset = (page - 1) * limit;
    const search = req.query.search as string || '';
    const topicId = req.query.topicId as string || '';
    const statusId = req.query.statusId as string || '';
    const channel = req.query.channel as string || '';
    const all = req.query.all === 'true';

    try {
        let whereClause = 'WHERE (req.parent_req_id IS NULL OR req.req_st_id = 2)';
        const params: any[] = [];
        let pIndex = 1;

        if (search) {
            const cleanSearch = search.trim().replace(/^#/, '');
            whereClause += ` AND (
                CAST(req.req_id AS TEXT) ILIKE $${pIndex} OR 
                TRIM(req.first_name || ' ' || req.last_name) ILIKE $${pIndex} OR 
                req.location ILIKE $${pIndex}
            )`;
            params.push(`%${cleanSearch}%`);
            pIndex++;
        }

        if (topicId) {
            whereClause += ` AND req.topic_id = $${pIndex}`;
            params.push(topicId);
            pIndex++;
        }

        if (statusId) {
            whereClause += ` AND req.req_st_id = $${pIndex}`;
            params.push(statusId);
            pIndex++;
        }

        if (channel) {
            whereClause += ` AND req.channel = $${pIndex}`;
            params.push(channel);
            pIndex++;
        }

        if (all) {
            const result = await pool.query(
                `SELECT req.req_id, req.channel, t.topic_name AS topic_name, rs.req_st_name AS req_st_name, 
                 req.location, req.latitude, req.longitude, NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') AS full_name
                 FROM requests req
                 LEFT JOIN topics t ON req.topic_id = t.topic_id
                 LEFT JOIN request_status rs ON req.req_st_id = rs.req_st_id
                 ${whereClause}
                 ORDER BY req.created_at DESC`,
                params
            );
            return res.json(result.rows);
        }

        const countResult = await pool.query(
            `SELECT COUNT(*) FROM requests req ${whereClause}`,
            params
        );
        const total = parseInt(countResult.rows[0].count);

        const result = await pool.query(
            `SELECT req.req_id, req.channel, req.req_st_id, t.topic_name AS topic, req.details, req.location, TO_CHAR(req.incident_date, 'YYYY-MM-DD') AS incident_date, req.incident_time, rs.req_st_name AS status,
             TO_CHAR(req.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at,
             TO_CHAR(req.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS updated_at,
             req.first_name, req.last_name, req.phone, req.latitude, req.longitude, NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') AS full_name,
             aia.ai_reason, aia.ai_confidence, req.parent_req_id, rt.assigned_to,
             CASE 
                 WHEN su.user_id IS NOT NULL THEN NULLIF(TRIM(su.first_name || ' ' || su.last_name), '')
                 WHEN rt.assigned_to IS NOT NULL OR rt.assigned_at IS NOT NULL OR req.req_st_id IN (3, 4, 5, 6) THEN 'เจ้าหน้าที่'
                 ELSE NULL 
             END AS assigned_full_name,
             (WITH RECURSIVE dup_tree AS (SELECT req_id FROM requests WHERE parent_req_id = req.req_id AND req_st_id != 2 UNION ALL SELECT r.req_id FROM requests r JOIN dup_tree dt ON r.parent_req_id = dt.req_id WHERE r.req_st_id != 2) SELECT COUNT(*) FROM dup_tree) AS duplicate_count,
             (r_eval.rating IS NOT NULL) AS is_rated
             FROM requests req
             LEFT JOIN topics t ON req.topic_id = t.topic_id
             LEFT JOIN request_status rs ON req.req_st_id = rs.req_st_id
             LEFT JOIN request_tasks rt ON req.req_id = rt.req_id
             LEFT JOIN users su ON rt.assigned_to = su.user_id
             LEFT JOIN request_ai_audits aia ON req.req_id = aia.req_id
             LEFT JOIN ratings r_eval ON req.req_id = r_eval.req_id
             ${whereClause}
             ORDER BY req.created_at DESC
             LIMIT $${pIndex} OFFSET $${pIndex + 1}`,
            [...params, limit, offset]
        );
        res.json({ data: result.rows, total });
    } catch (err) {
        console.error('❌ DB Select Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงรายละเอียดเรื่องเดียว
router.get('/core/requests/:id', verifyToken, checkPermission(['REQUESTS_VIEW', 'TASKS_VIEW', 'MANAGER_VIEW']), async (req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT req.req_id, req.channel, req.req_st_id, t.topic_name AS topic, req.details, req.location, TO_CHAR(req.incident_date, 'YYYY-MM-DD') AS incident_date, req.incident_time, rs.req_st_name AS status,
             TO_CHAR(req.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at,
             TO_CHAR(req.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS updated_at,
             req.first_name, req.last_name, req.phone, req.latitude, req.longitude, NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') AS full_name,
             aia.ai_reason, aia.ai_confidence, req.parent_req_id, rt.assigned_to, rt.submission_note, rt.rework_note,
             TO_CHAR(rt.submitted_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS submitted_at,
             TO_CHAR(rt.reworked_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS reworked_at,
             CASE 
                 WHEN su.user_id IS NOT NULL THEN NULLIF(TRIM(su.first_name || ' ' || su.last_name), '')
                 WHEN rt.assigned_to IS NOT NULL OR rt.assigned_at IS NOT NULL OR req.req_st_id IN (3, 4, 5, 6) THEN 'เจ้าหน้าที่'
                 ELSE NULL 
             END AS assigned_full_name,
              r_staff.role_name AS assigned_role_name,
              (SELECT COUNT(*) FROM requests WHERE parent_req_id = req.req_id AND req_st_id != 2) AS duplicate_count,
              (r_eval.rating IS NOT NULL) AS is_rated,
              r_eval.rating AS rating_score,
              r_eval.review AS rating_review,
              TO_CHAR(r_eval.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS rated_at,
              (SELECT COALESCE(NULLIF(TRIM(u.first_name || ' ' || u.last_name), ''), 'ธุรการส่วนกลาง')
               FROM request_logs l 
               LEFT JOIN users u ON l.actor_id = u.user_id 
               WHERE l.req_id = req.req_id AND l.action_type = 'RATING' AND (l.actor_id IS NOT NULL OR l.note LIKE '%เจ้าหน้าที่ประเมิน%') 
               ORDER BY l.created_at DESC LIMIT 1) AS rated_by_name
              FROM requests req
              LEFT JOIN topics t ON req.topic_id = t.topic_id
              LEFT JOIN request_status rs ON req.req_st_id = rs.req_st_id
              LEFT JOIN request_tasks rt ON req.req_id = rt.req_id
              LEFT JOIN users su ON rt.assigned_to = su.user_id
              LEFT JOIN roles r_staff ON su.role_id = r_staff.role_id
              LEFT JOIN request_ai_audits aia ON req.req_id = aia.req_id
              LEFT JOIN ratings r_eval ON req.req_id = r_eval.req_id
              WHERE req.req_id = $1`,
            [req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ status: 'error', message: 'Not Found' });
        res.json(result.rows[0]);
    } catch (err) {
        console.error('❌ DB Select One Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint บันทึกคะแนน (Call Center)
router.post('/core/requests/:id/rating', verifyToken, checkPermission('REQUESTS_MANAGE'), async (req: Request, res: Response) => {
    const reqId = req.params.id;
    const { rating, review } = req.body;
    const userId = (req as any).user.userId || (req as any).user.user_id;

    const numRating = Number(rating);
    if (!numRating || numRating < 1 || numRating > 5) {
        return res.status(400).json({ status: 'error', message: 'กรุณาระบุคะแนน 1-5 ดาว' });
    }

    try {
        const checkReq = await pool.query(
            `SELECT req_id, req_st_id, channel FROM requests WHERE req_id = $1`,
            [reqId]
        );
        if (checkReq.rows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'ไม่พบข้อมูลเรื่องร้องเรียน' });
        }

        const currentReq = checkReq.rows[0];
        if (currentReq.req_st_id !== 5) {
            return res.status(400).json({ status: 'error', message: 'ประเมินความพึงพอใจได้เฉพาะเรื่องที่เสร็จสิ้นแล้วเท่านั้น' });
        }

        const ratingResult = await pool.query(
            `INSERT INTO ratings (req_id, rating, review) VALUES ($1, $2, $3) ON CONFLICT (req_id) DO NOTHING RETURNING req_id`,
            [reqId, numRating, review?.trim() || null]
        );

        if (ratingResult.rows.length === 0) {
            return res.status(400).json({ status: 'error', message: 'เรื่องนี้ได้รับการประเมินความพึงพอใจแล้ว' });
        }

        await logActivity(pool, {
            reqId: String(reqId),
            actionType: 'RATING',
            fromStatusId: null,
            toStatusId: null,
            actorId: userId,
            note: `เจ้าหน้าที่ประเมินความพึงพอใจแทนประชาชน`
        });

        res.json({ status: 'success', message: 'บันทึกคะแนนและข้อเสนอแนะเรียบร้อยแล้ว' });
    } catch (err: any) {
        console.error('❌ Call Center Rating Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงเรื่องที่ซ้ำ
router.get('/core/requests/:id/duplicates', verifyToken, checkPermission(['REQUESTS_VIEW', 'TASKS_VIEW', 'MANAGER_VIEW']), async (req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT req.req_id, req.channel, req.details, TO_CHAR(req.created_at, 'YYYY-MM-DD HH24:MI') AS created_at, 
             NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') AS full_name,
             aia.ai_reason, aia.ai_confidence
             FROM requests req
             LEFT JOIN request_ai_audits aia ON req.req_id = aia.req_id
             WHERE req.parent_req_id = $1 AND req.req_st_id != 2
             ORDER BY req.created_at DESC`,
            [req.params.id]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงประวัติคำร้อง (Activity Logs)
router.get('/core/requests/:id/logs', verifyToken, checkPermission(['REQUESTS_VIEW', 'TASKS_VIEW', 'MANAGER_VIEW']), async (req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT 
                    l.log_id,
                    l.req_id,
                    l.action_type,
                    l.from_st_id,
                    rs_from.req_st_name AS from_status_name,
                    l.to_st_id,
                    rs_to.req_st_name AS to_status_name,
                    l.assigned_to,
                    CASE 
                        WHEN u_tech.user_id IS NOT NULL THEN NULLIF(TRIM(u_tech.first_name || ' ' || u_tech.last_name), '') 
                        WHEN l.assigned_to IS NOT NULL THEN 'เจ้าหน้าที่' 
                        WHEN l.action_type IN ('ASSIGN', 'SUBMIT', 'REWORK') THEN 'เจ้าหน้าที่'
                        ELSE NULL 
                    END AS technician_name,
                    l.actor_id,
                    req.channel AS channel,
                    CASE 
                        WHEN l.actor_id IS NOT NULL AND u_actor.user_id IS NOT NULL THEN NULLIF(TRIM(u_actor.first_name || ' ' || u_actor.last_name), '')
                        WHEN l.action_type = 'MERGE' THEN 'AI'
                        WHEN l.action_type = 'CREATED' AND req.channel = 'LINE' THEN NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') || ' (ผู้แจ้ง)'
                        WHEN l.action_type = 'CANCEL' AND l.actor_id IS NULL AND req.channel = 'LINE' THEN NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') || ' (ผู้แจ้ง)'
                        WHEN l.action_type = 'RATING' AND (l.note LIKE '%เจ้าหน้าที่ประเมิน%' OR l.actor_id IS NOT NULL OR req.channel = 'CALL') THEN COALESCE(NULLIF(TRIM(u_actor.first_name || ' ' || u_actor.last_name), ''), 'ธุรการส่วนกลาง')
                        WHEN l.action_type = 'RATING' AND req.channel = 'LINE' AND l.actor_id IS NULL THEN NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') || ' (ผู้แจ้ง)'
                        WHEN l.action_type IN ('APPROVE', 'REWORK') THEN 'หัวหน้า'
                        WHEN l.action_type IN ('SUBMIT') THEN 'เจ้าหน้าที่'
                        ELSE 'ธุรการส่วนกลาง'
                    END AS actor_name,
                    CASE 
                        WHEN l.action_type = 'CREATED' AND req.channel = 'LINE' THEN NULL
                        WHEN l.action_type = 'RATING' AND (req.channel = 'LINE' OR l.note LIKE '%ผ่าน LINE OA%') AND l.actor_id IS NULL THEN NULL
                        WHEN l.action_type = 'CANCEL' AND l.actor_id IS NULL AND req.channel = 'LINE' THEN NULL
                        WHEN l.action_type = 'MERGE' THEN NULL
                        WHEN u_actor.user_id IS NOT NULL THEN r_actor.role_name
                        WHEN l.action_type IN ('APPROVE', 'REWORK') THEN 'หัวหน้า'
                        WHEN l.action_type IN ('SUBMIT') THEN 'เจ้าหน้าที่'
                        WHEN l.action_type IN ('CREATED', 'ASSIGN', 'SPLIT', 'RATING', 'CANCEL') AND req.channel = 'CALL' THEN 'ธุรการส่วนกลาง'
                        WHEN l.action_type IN ('ASSIGN', 'SPLIT') THEN 'ธุรการส่วนกลาง'
                        ELSE 'ธุรการส่วนกลาง'
                    END AS actor_role,
                    l.note,
                    TO_CHAR(l.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at
                FROM request_logs l
                LEFT JOIN requests req ON l.req_id = req.req_id
                LEFT JOIN request_status rs_from ON l.from_st_id = rs_from.req_st_id
                LEFT JOIN request_status rs_to ON l.to_st_id = rs_to.req_st_id
                LEFT JOIN users u_tech ON l.assigned_to = u_tech.user_id
                LEFT JOIN users u_actor ON l.actor_id = u_actor.user_id
                LEFT JOIN roles r_actor ON u_actor.role_id = r_actor.role_id
                WHERE l.req_id = $1
                ORDER BY l.created_at ASC, l.log_id ASC`,
            [req.params.id]
        );
        const formattedLogs = result.rows.map(log => {
            let actor_name = log.actor_name;
            let actor_role = log.actor_role;
            let technician_name = log.technician_name;

            if (log.action_type === 'MERGE') {
                technician_name = null;

                if (actor_name === 'AI' && log.note) {
                    const match = log.note.match(/\[โมเดล\s*:\s*([^\]]+)\]/);
                    if (match && match[1]) {
                        actor_name = `AI (${match[1].trim()})`;
                    }
                }
            }

            const isCitizenAction = (
                (log.action_type === 'CREATED' && log.channel === 'LINE') ||
                (log.action_type === 'RATING' && (log.channel === 'LINE' || log.note?.includes('ผ่าน LINE OA')) && !log.actor_id) ||
                (log.action_type === 'CANCEL' && log.channel === 'LINE' && !log.actor_id)
            );

            if (isCitizenAction) {
                actor_role = null;
            } else if (!actor_role && (log.channel === 'CALL' || log.note?.includes('โทรศัพท์') || log.note?.includes('เจ้าหน้าที่ประเมิน'))) {
                actor_role = 'ธุรการส่วนกลาง';
            }

            return {
                ...log,
                actor_name,
                actor_role,
                technician_name
            };
        });
        res.json(formattedLogs);
    } catch (err) {
        console.error('❌ DB Select Logs Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงสถิติคำร้อง (Dashboard)
router.get('/core/stats', verifyToken, async (req: Request, res: Response) => {
    try {
        const timeRange = ((req.query.timeRange || req.query.time_range || 'all') as string).toLowerCase();
        let dateCondition = '';
        let duplicateDateCondition = '';
        if (timeRange === '7d') {
            dateCondition = " AND req.created_at >= NOW() - INTERVAL '7 days'";
            duplicateDateCondition = " AND created_at >= NOW() - INTERVAL '7 days'";
        } else if (timeRange === '30d') {
            dateCondition = " AND req.created_at >= NOW() - INTERVAL '30 days'";
            duplicateDateCondition = " AND created_at >= NOW() - INTERVAL '30 days'";
        }

        const result = await pool.query(
            `SELECT rs.req_st_id AS status_id, rs.req_st_name AS status, COUNT(req.req_id) AS count 
             FROM request_status rs 
             LEFT JOIN requests req ON rs.req_st_id = req.req_st_id AND (req.parent_req_id IS NULL OR req.req_st_id = 2)${dateCondition}
             GROUP BY rs.req_st_id, rs.req_st_name 
             ORDER BY rs.req_st_sort ASC`
        );

        const totalResult = await pool.query(`SELECT COUNT(*) FROM requests req WHERE (req.parent_req_id IS NULL OR req.req_st_id = 2)${dateCondition}`);
        const duplicateRelatedResult = await pool.query(`SELECT COUNT(*) FROM requests WHERE (parent_req_id IS NOT NULL OR req_id IN (SELECT DISTINCT parent_req_id FROM requests WHERE parent_req_id IS NOT NULL))${duplicateDateCondition}`);

        const channelResult = await pool.query(
            `SELECT channel, COUNT(*) AS count 
             FROM requests req
             WHERE (req.parent_req_id IS NULL OR req.req_st_id = 2)${dateCondition}
             GROUP BY channel`
        );
        let lineCount = 0;
        let callCount = 0;
        for (const row of channelResult.rows) {
            const ch = (row.channel || '').trim();
            if (ch === 'LINE') lineCount += parseInt(row.count || '0', 10);
            if (ch === 'CALL') callCount += parseInt(row.count || '0', 10);
        }

        res.json({
            total: parseInt(totalResult.rows[0].count),
            duplicates: parseInt(duplicateRelatedResult.rows[0].count),
            byStatus: result.rows.map(r => ({ status_id: r.status_id, status: r.status, count: parseInt(r.count || 0) })),
            byChannel: {
                line: lineCount,
                call: callCount
            }
        });
    } catch (err) {
        console.error('❌ DB Stats Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงสถิติผู้บริหาร (Dashboard)
router.get('/core/executive-stats', verifyToken, async (req: Request, res: Response) => {
    try {
        const timeRange = ((req.query.timeRange || req.query.time_range || 'all') as string).toLowerCase();
        let reqDateCondition = '';
        let ratingDateCondition = '';
        if (timeRange === '7d') {
            reqDateCondition = " AND req.created_at >= NOW() - INTERVAL '7 days'";
            ratingDateCondition = " WHERE created_at >= NOW() - INTERVAL '7 days'";
        } else if (timeRange === '30d') {
            reqDateCondition = " AND req.created_at >= NOW() - INTERVAL '30 days'";
            ratingDateCondition = " WHERE created_at >= NOW() - INTERVAL '30 days'";
        }

        const topicResult = await pool.query(
            `SELECT t.topic_id, t.topic_name,
                    COUNT(req.req_id) AS total_count,
                    COUNT(CASE WHEN req.req_st_id = 5 THEN 1 END) AS resolved_count,
                    COUNT(CASE WHEN req.req_st_id = 3 THEN 1 END) AS in_progress_count,
                    COUNT(CASE WHEN req.req_st_id IN (1, 2) THEN 1 END) AS pending_count
             FROM topics t
             LEFT JOIN requests req ON t.topic_id = req.topic_id AND (req.parent_req_id IS NULL OR req.req_st_id = 2)${reqDateCondition}
             GROUP BY t.topic_id, t.topic_name
             ORDER BY total_count DESC`
        );

        const trendResult = await pool.query(
            `SELECT TO_CHAR(req.created_at, 'YYYY-MM') AS month_key,
                    TO_CHAR(req.created_at, 'Mon YYYY') AS month_label,
                    COUNT(req.req_id) AS total_submitted,
                    COUNT(CASE WHEN req.req_st_id = 5 THEN 1 END) AS total_resolved
             FROM requests req
             WHERE req.created_at >= NOW() - INTERVAL '6 months'
             GROUP BY TO_CHAR(req.created_at, 'YYYY-MM'), TO_CHAR(req.created_at, 'Mon YYYY')
             ORDER BY month_key ASC`
        );

        const avgTimeResult = await pool.query(
            `SELECT AVG(EXTRACT(EPOCH FROM (updated_at - created_at))/86400) AS avg_days
             FROM requests req
             WHERE req_st_id = 5 AND updated_at IS NOT NULL${reqDateCondition}`
        );

        const aiStatsResult = await pool.query(
            `SELECT COUNT(*) AS total_auto_duplicates,
                    AVG(CAST(aia.ai_confidence AS FLOAT)) AS avg_confidence
             FROM requests req
             JOIN request_ai_audits aia ON req.req_id = aia.req_id
             WHERE req.parent_req_id IS NOT NULL AND aia.ai_confidence IS NOT NULL${reqDateCondition}`
        );

        const ratingSummaryResult = await pool.query(
            `SELECT 
                COUNT(*) AS total_reviews,
                AVG(rating)::numeric(3,1) AS avg_rating,
                COUNT(CASE WHEN rating >= 4 THEN 1 END) AS positive_reviews,
                COUNT(CASE WHEN review IS NOT NULL AND TRIM(review) <> '' THEN 1 END) AS total_feedback_comments,
                COUNT(CASE WHEN rating = 5 THEN 1 END) AS star5,
                COUNT(CASE WHEN rating = 4 THEN 1 END) AS star4,
                COUNT(CASE WHEN rating = 3 THEN 1 END) AS star3,
                COUNT(CASE WHEN rating = 2 THEN 1 END) AS star2,
                COUNT(CASE WHEN rating = 1 THEN 1 END) AS star1
             FROM ratings${ratingDateCondition}`
        );

        const ratingByTopicResult = await pool.query(
            `SELECT t.topic_id, t.topic_name,
                    COUNT(rt.rating) AS review_count,
                    ROUND(AVG(rt.rating)::numeric, 1) AS avg_rating
             FROM topics t
             JOIN requests req ON t.topic_id = req.topic_id
             JOIN ratings rt ON req.req_id = rt.req_id
             ${ratingDateCondition ? ratingDateCondition.replace('WHERE created_at', 'WHERE rt.created_at') : ''}
             GROUP BY t.topic_id, t.topic_name
             ORDER BY avg_rating DESC, review_count DESC`
        );

        const recentReviewsResult = await pool.query(
            `SELECT rt.req_id, rt.rating, rt.review,
                    TO_CHAR(rt.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at,
                    t.topic_name,
                    TRIM(u.first_name || ' ' || u.last_name) AS staff_name,
                    u.line_picture_url AS staff_picture_url
             FROM ratings rt
             JOIN requests req ON rt.req_id = req.req_id
             LEFT JOIN topics t ON req.topic_id = t.topic_id
             LEFT JOIN request_tasks rtask ON req.req_id = rtask.req_id
             LEFT JOIN users u ON rtask.assigned_to = u.user_id
             ${ratingDateCondition ? ratingDateCondition.replace('WHERE created_at', 'WHERE rt.created_at') : ''}
             ORDER BY rt.created_at DESC
             LIMIT 8`
        );

        const staffPerfResult = await pool.query(
            `SELECT 
                u.user_id,
                u.username,
                u.first_name,
                u.last_name,
                TRIM(u.first_name || ' ' || u.last_name) AS full_name,
                r.role_name,
                u.line_picture_url,
                COUNT(DISTINCT req.req_id) AS total_assigned,
                COUNT(DISTINCT CASE WHEN req.req_st_id = 5 THEN req.req_id END) AS completed_tasks,
                COUNT(DISTINCT CASE WHEN req.req_st_id IN (1, 3, 6) AND req.parent_req_id IS NULL THEN req.req_id END) AS active_tasks,
                COALESCE(ROUND(AVG(rt.rating)::numeric, 1), 0.0) AS avg_rating,
                COUNT(rt.rating) AS review_count,
                COUNT(CASE WHEN rt.rating = 5 THEN 1 END) AS star5_count,
                COALESCE(ROUND(AVG(CASE WHEN req.req_st_id = 5 AND req.updated_at IS NOT NULL THEN EXTRACT(EPOCH FROM (req.updated_at - req.created_at))/86400 END)::numeric, 1), 1.0) AS avg_days
             FROM users u
             LEFT JOIN roles r ON u.role_id = r.role_id
             LEFT JOIN request_tasks rtask ON rtask.assigned_to = u.user_id
             LEFT JOIN requests req ON rtask.req_id = req.req_id${reqDateCondition}
             LEFT JOIN ratings rt ON req.req_id = rt.req_id
             WHERE u.user_st_id = 1 AND u.role_id = 4
             GROUP BY u.user_id, u.username, u.first_name, u.last_name, r.role_name, u.line_picture_url
             ORDER BY avg_rating DESC, completed_tasks DESC, total_assigned DESC`
        );

        const rSummary = ratingSummaryResult.rows[0];
        const totalReviews = parseInt(rSummary?.total_reviews || '0');
        const positiveReviews = parseInt(rSummary?.positive_reviews || '0');
        const positiveRate = totalReviews > 0 ? Math.round((positiveReviews / totalReviews) * 100) : 0;

        const THAI_MONTHS_SHORT = [
            'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
            'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
        ];

        res.json({
            status: 'success',
            byTopic: topicResult.rows.map(r => ({
                topic_id: r.topic_id,
                topic_name: r.topic_name,
                total_count: parseInt(r.total_count || 0),
                resolved_count: parseInt(r.resolved_count || 0),
                in_progress_count: parseInt(r.in_progress_count || 0),
                pending_count: parseInt(r.pending_count || 0)
            })),
            monthlyTrends: trendResult.rows.map(r => {
                const [yearStr, monthStr] = (r.month_key || '').split('-');
                const m = parseInt(monthStr, 10);
                const y = parseInt(yearStr, 10);
                const thaiYearShort = !isNaN(y) ? String(y + 543).slice(-2) : '';
                const thaiMonthLabel = (!isNaN(m) && m >= 1 && m <= 12)
                    ? `${THAI_MONTHS_SHORT[m - 1]} ${thaiYearShort}`
                    : r.month_label;

                return {
                    month_key: r.month_key,
                    month_label: thaiMonthLabel,
                    total_submitted: parseInt(r.total_submitted || 0),
                    total_resolved: parseInt(r.total_resolved || 0)
                };
            }),
            avgResolutionDays: parseFloat(avgTimeResult.rows[0]?.avg_days || '1.5').toFixed(1),
            aiDuplicatesCount: parseInt(aiStatsResult.rows[0]?.total_auto_duplicates || 0),
            aiAvgConfidence: (parseFloat(aiStatsResult.rows[0]?.avg_confidence || '0.85') * 100).toFixed(0),
            reviews: {
                totalReviews,
                avgRating: parseFloat(rSummary?.avg_rating || '0.0').toFixed(1),
                positiveRate,
                totalFeedbackComments: parseInt(rSummary?.total_feedback_comments || '0'),
                distribution: {
                    star5: parseInt(rSummary?.star5 || '0'),
                    star4: parseInt(rSummary?.star4 || '0'),
                    star3: parseInt(rSummary?.star3 || '0'),
                    star2: parseInt(rSummary?.star2 || '0'),
                    star1: parseInt(rSummary?.star1 || '0')
                },
                byTopic: ratingByTopicResult.rows.map(r => ({
                    topic_id: r.topic_id,
                    topic_name: r.topic_name,
                    review_count: parseInt(r.review_count || 0),
                    avg_rating: parseFloat(r.avg_rating || '0.0')
                })),
                recent: recentReviewsResult.rows.map(r => ({
                    req_id: r.req_id,
                    rating: parseInt(r.rating),
                    review: r.review,
                    created_at: r.created_at,
                    topic_name: r.topic_name,
                    staff_name: r.staff_name,
                    staff_picture_url: r.staff_picture_url || null
                }))
            },
            staffPerformance: staffPerfResult.rows.map(s => ({
                user_id: s.user_id,
                username: s.username,
                full_name: s.full_name || s.username,
                role_name: s.role_name,
                line_picture_url: s.line_picture_url || null,
                total_assigned: parseInt(s.total_assigned || '0'),
                completed_tasks: parseInt(s.completed_tasks || '0'),
                active_tasks: parseInt(s.active_tasks || '0'),
                avg_rating: parseFloat(s.avg_rating || '0.0'),
                review_count: parseInt(s.review_count || '0'),
                star5_count: parseInt(s.star5_count || '0'),
                avg_days: parseFloat(s.avg_days || '1.0').toFixed(1)
            }))
        });
    } catch (err) {
        console.error('❌ DB Executive Stats Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงภาพแต่ละคำร้อง
router.get('/core/requests/:id/image', verifyToken, checkPermission(['REQUESTS_VIEW', 'TASKS_VIEW', 'MANAGER_VIEW']), async (req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT image_data, COALESCE(image_type, 'BEFORE') AS image_type 
             FROM request_images 
             WHERE req_id = $1 
             ORDER BY req_img_id ASC`,
            [req.params.id]
        );
        const beforeImages = result.rows.filter(r => r.image_type === 'BEFORE').map(r => r.image_data);
        const afterImages = result.rows.filter(r => r.image_type === 'AFTER').map(r => r.image_data);
        const allImages = [...beforeImages, ...afterImages];

        res.json({
            image_datas: allImages,
            before_images: beforeImages,
            after_images: afterImages
        });
    } catch (err) {
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงข้อมูลช่าง/เจ้าหน้าที่
router.get('/core/staff', verifyToken, async (_req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT u.user_id, u.first_name, u.last_name, u.username, u.role_id, r.role_name,
                    NULLIF(TRIM(u.first_name || ' ' || u.last_name), '') AS full_name,
                    COUNT(CASE WHEN req.req_st_id IN (1, 3, 6) AND req.parent_req_id IS NULL THEN 1 END)::int AS pending_tasks,
                    COUNT(CASE WHEN req.req_st_id NOT IN (5, 7) AND req.parent_req_id IS NULL THEN 1 END)::int AS total_active_tasks
             FROM users u
             LEFT JOIN roles r ON u.role_id = r.role_id
             LEFT JOIN request_tasks rt ON rt.assigned_to = u.user_id
             LEFT JOIN requests req ON rt.req_id = req.req_id
             WHERE u.user_st_id = 1 AND u.role_id = 4
             GROUP BY u.user_id, u.first_name, u.last_name, u.username, u.role_id, r.role_name
             ORDER BY u.first_name ASC`
        );
        res.json(result.rows);
    } catch (err) {
        console.error('❌ DB Select Staff Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint อัปเดตสถานะคำร้อง
router.post('/update-status', verifyToken, checkPermission('REQUESTS_MANAGE'), async (req: Request, res: Response) => {
    const { requestId, status, parentRequestId, clearParent, assignedTo } = req.body;
    try {
        if (assignedTo) {
            const staffCheck = await pool.query(`SELECT user_id FROM users WHERE user_id = $1 AND role_id = 4 AND user_st_id = 1`, [assignedTo]);
            if (staffCheck.rows.length === 0) {
                return res.status(400).json({ status: 'error', message: 'ผู้ใช้งานที่เลือกไม่ใช่ช่าง/เจ้าหน้าที่' });
            }
        }

        let targetStatus = status;
        if (!targetStatus && assignedTo !== undefined) {
            targetStatus = 3;
        }

        const sr = await pool.query(
            `SELECT req_st_id, req_st_name FROM request_status WHERE req_st_id::text = $1 OR req_st_name = $1`,
            [String(targetStatus)]
        );
        if (sr.rows.length === 0) return res.status(400).json({ status: 'error', message: 'Invalid Status' });

        const rr = await pool.query(
            `SELECT req.user_id, rt.assigned_to, req.parent_req_id, req.req_st_id, rs.req_st_name AS current_status_name, t.topic_name AS topic 
             FROM requests req 
             LEFT JOIN request_tasks rt ON req.req_id = rt.req_id
             LEFT JOIN request_status rs ON req.req_st_id = rs.req_st_id 
             LEFT JOIN topics t ON req.topic_id = t.topic_id 
             WHERE req.req_id = $1`,
            [requestId]
        );
        if (rr.rows.length === 0) return res.status(404).json({ status: 'error', message: 'Not Found' });

        const currentStatusId = rr.rows[0].req_st_id;
        const targetStatusId = sr.rows[0].req_st_id;
        const currentAssignedTo = rr.rows[0].assigned_to;
        const isChildRequest = Boolean(rr.rows[0].parent_req_id);
        const newAssignedTo = assignedTo ? parseInt(assignedTo) : null;

        if (isChildRequest && assignedTo !== undefined && newAssignedTo !== currentAssignedTo) {
            return res.status(400).json({
                status: 'error',
                message: 'เรื่องที่ซ้ำไม่สามารถแก้ไขช่างได้ ช่างจะสืบทอดจากเรื่องหลักเท่านั้น'
            });
        }

        if (currentAssignedTo && assignedTo !== undefined && !newAssignedTo) {
            return res.status(400).json({
                status: 'error',
                message: 'เรื่องที่มอบหมายช่างแล้วไม่สามารถยกเลิกการมอบหมายได้ สามารถเปลี่ยนช่างผู้รับผิดชอบเป็นคนอื่นได้เท่านั้น'
            });
        }

        if (targetStatusId === 7 && ![1, 2].includes(currentStatusId)) {
            return res.status(400).json({
                status: 'error',
                message: 'ไม่สามารถยกเลิกเรื่องนี้ได้ (สามารถยกเลิกได้เฉพาะในสถานะ "รอรับเรื่อง" หรือ "รอตรวจสอบ" เท่านั้น)'
            });
        }

        if (assignedTo !== undefined) {
            const techId = assignedTo ? parseInt(assignedTo) : null;
            if (techId) {
                await pool.query(
                    `INSERT INTO request_tasks (req_id, assigned_to, assigned_at)
                     SELECT req_id, $2, NOW() AT TIME ZONE 'Asia/Bangkok'
                     FROM requests
                     WHERE req_id = $1 OR (parent_req_id = $1 AND req_st_id != 2)
                     ON CONFLICT (req_id) DO UPDATE SET
                         assigned_to = EXCLUDED.assigned_to,
                         assigned_at = EXCLUDED.assigned_at`,
                    [requestId, techId]
                );
            } else {
                await pool.query(
                    `UPDATE request_tasks SET assigned_to = NULL
                     WHERE req_id = $1 OR req_id IN (SELECT req_id FROM requests WHERE parent_req_id = $1 AND req_st_id != 2)`,
                    [requestId]
                );
            }
        } else if (parentRequestId) {
            const parentTask = await pool.query(`SELECT assigned_to FROM request_tasks WHERE req_id = $1`, [parentRequestId]);
            if (parentTask.rows.length > 0 && parentTask.rows[0].assigned_to) {
                await pool.query(
                    `INSERT INTO request_tasks (req_id, assigned_to, assigned_at)
                     VALUES ($1, $2, NOW() AT TIME ZONE 'Asia/Bangkok')
                     ON CONFLICT (req_id) DO UPDATE SET
                         assigned_to = EXCLUDED.assigned_to,
                         assigned_at = EXCLUDED.assigned_at`,
                    [requestId, parentTask.rows[0].assigned_to]
                );
            }
        }

        let updateQuery = `UPDATE requests SET req_st_id = $1, updated_at = NOW() AT TIME ZONE 'Asia/Bangkok'`;
        let updateParams: any[] = [sr.rows[0].req_st_id, requestId];
        let paramIdx = 3;

        if (parentRequestId) {
            updateQuery += `, parent_req_id = $${paramIdx}`;
            updateParams.push(parentRequestId);
            paramIdx++;
        } else if (clearParent === true) {
            updateQuery += `, parent_req_id = NULL`;
        }

        updateQuery += ` WHERE req_id = $2 OR (parent_req_id = $2 AND req_st_id != 2)`;
        await pool.query(updateQuery, updateParams);

        const actorId = (req as any).user?.userId || (req as any).user?.user_id || null;
        let actionType: 'MERGE' | 'SPLIT' | 'APPROVE' | 'REWORK' | 'ASSIGN' | 'CANCEL' = 'ASSIGN';
        let logNote: string | null = req.body.note || null;
        const finalAssignedTo = assignedTo !== undefined ? (assignedTo ? parseInt(assignedTo) : null) : currentAssignedTo;

        if (parentRequestId) {
            actionType = 'MERGE';
            logNote = logNote || `รวมเข้ากับเรื่องหลัก ${parentRequestId}`;
        } else if (clearParent === true) {
            actionType = 'SPLIT';
            logNote = logNote || 'แยกเรื่องออกจากเรื่องหลัก';
        } else if (targetStatusId === 5 && currentStatusId === 4) {
            actionType = 'APPROVE';
            logNote = logNote || 'ตรวจรับงานผ่านเกณฑ์ อนุมัติปิดงานเรียบร้อย';
        } else if (targetStatusId === 6) {
            actionType = 'REWORK';
            logNote = logNote || 'หัวหน้าสั่งแก้ไขงาน';
        } else if (targetStatusId === 7) {
            actionType = 'CANCEL';
            logNote = logNote || 'ยกเลิกเรื่อง';
        } else {
            actionType = 'ASSIGN';
            logNote = logNote || (newAssignedTo ? 'มอบหมายช่างผู้รับผิดชอบ' : 'ยกเลิกการมอบหมายช่าง');
        }

        await logActivity(pool, {
            reqId: requestId,
            actionType,
            fromStatusId: currentStatusId,
            toStatusId: targetStatusId,
            assignedTo: finalAssignedTo,
            actorId,
            note: logNote
        });

        const NOTIFIABLE_STATUS_IDS = [3, 5, 7];
        if (NOTIFIABLE_STATUS_IDS.includes(targetStatusId)) {
            try {
                let assignedStaffName: string | undefined = undefined;
                if (finalAssignedTo && !isNaN(Number(finalAssignedTo))) {
                    const staffRes = await pool.query(`SELECT TRIM(first_name || ' ' || last_name) AS full_name FROM users WHERE user_id = $1`, [parseInt(String(finalAssignedTo))]);
                    if (staffRes.rows.length > 0 && staffRes.rows[0].full_name) {
                        assignedStaffName = staffRes.rows[0].full_name;
                    }
                }

                if (rr.rows[0]?.user_id) {
                    try {
                        const flexMessage = statusUpdateFlex(rr.rows[0].topic || '', targetStatusId, requestId, assignedStaffName, targetStatusId === 7 ? logNote : undefined);
                        await client.pushMessage({ to: rr.rows[0].user_id, messages: [flexMessage] });
                    } catch (lineErr: any) {
                        console.warn(`⚠️ Could not send LINE to main user ${rr.rows[0].user_id} :`, lineErr?.message || lineErr);
                    }
                }

                const children = await pool.query(`SELECT user_id, t.topic_name AS topic, req_id FROM requests req LEFT JOIN topics t ON req.topic_id = t.topic_id WHERE parent_req_id = $1 AND req.req_st_id != 2`, [requestId]);
                for (const child of children.rows) {
                    if (child.user_id) {
                        try {
                            const childFlex = statusUpdateFlex(child.topic || '', targetStatusId, child.req_id, assignedStaffName, targetStatusId === 7 ? logNote : undefined);
                            await client.pushMessage({ to: child.user_id, messages: [childFlex] });
                        } catch (lineErr: any) {
                            console.warn(`⚠️ Could not send LINE to child user ${child.user_id} :`, lineErr?.message || lineErr);
                        }
                    }
                }
            } catch (notificationErr: any) {
                console.warn('⚠️ Notification process warning (non-fatal) :', notificationErr?.message || notificationErr);
            }
        }

        if (finalAssignedTo && !isNaN(Number(finalAssignedTo)) && (actionType === 'ASSIGN' || currentStatusId === 1)) {
            try {
                const staffLineRes = await pool.query(`SELECT line_user_id FROM users WHERE user_id = $1`, [parseInt(String(finalAssignedTo))]);
                const staffLineId = staffLineRes.rows[0]?.line_user_id;
                if (staffLineId) {
                    const taskFlex = staffTaskAssignedFlex(
                        requestId,
                        rr.rows[0]?.topic || '',
                        rr.rows[0]?.location || '',
                        rr.rows[0]?.details || ''
                    );
                    await client.pushMessage({ to: staffLineId, messages: [taskFlex] });
                }
            } catch (staffLineErr: any) {
                console.warn(`⚠️ Could not send task assignment LINE to staff :`, staffLineErr?.message || staffLineErr);
            }
        }

        res.json({ status: 'success', message: 'อัปเดตสถานะและข้อมูลเรียบร้อยแล้ว' });
    } catch (err) {
        console.error('❌ Status Update Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint เพิ่มหัวข้อ
router.post('/core/topics', verifyToken, checkPermission('TOPICS_MANAGE'), async (req: Request, res: Response) => {
    const { topic_name, topic_sort } = req.body;
    try {
        const check = await pool.query(`SELECT topic_id FROM topics WHERE topic_name = $1 OR topic_sort = $2`, [topic_name, topic_sort]);
        if (check.rows.length > 0) return res.status(400).json({ status: 'error', message: 'ชื่อหัวข้อหรือลำดับนี้มีอยู่ในระบบแล้ว' });

        const result = await pool.query(`INSERT INTO topics (topic_name, topic_sort) VALUES ($1, $2) RETURNING *`, [topic_name, topic_sort || 1]);
        res.json({ status: 'success', message: 'เพิ่มหัวข้อใหม่เรียบร้อยแล้ว', data: result.rows[0] });
    } catch (err: any) {
        if (err.code === '23505') return res.status(400).json({ status: 'error', message: 'ชื่อหัวข้อหรือลำดับนี้มีอยู่ในระบบแล้ว' });
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint อัปเดตหัวข้อ
router.put('/core/topics/:id', verifyToken, checkPermission('TOPICS_MANAGE'), async (req: Request, res: Response) => {
    const { topic_name, topic_sort } = req.body;
    try {
        const check = await pool.query(`SELECT topic_id FROM topics WHERE (topic_name = $1 OR topic_sort = $2) AND topic_id != $3`, [topic_name, topic_sort, req.params.id]);
        if (check.rows.length > 0) return res.status(400).json({ status: 'error', message: 'ชื่อหัวข้อหรือลำดับนี้มีอยู่ในระบบแล้ว' });

        await pool.query(`UPDATE topics SET topic_name = $1, topic_sort = $2 WHERE topic_id = $3`, [topic_name, topic_sort, req.params.id]);
        res.json({ status: 'success', message: 'อัปเดตข้อมูลหัวข้อเรียบร้อยแล้ว' });
    } catch (err: any) {
        if (err.code === '23505') return res.status(400).json({ status: 'error', message: 'ชื่อหัวข้อหรือลำดับนี้มีอยู่ในระบบแล้ว' });
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ลบหัวข้อ
router.delete('/core/topics/:id', verifyToken, checkPermission('TOPICS_MANAGE'), async (req: Request, res: Response) => {
    try {
        await pool.query(`DELETE FROM topics WHERE topic_id = $1`, [req.params.id]);
        res.json({ status: 'success', message: 'ลบหัวข้อเรียบร้อยแล้ว' });
    } catch (err) {
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint อัปเดตลำดับหัวข้อ
router.put('/core/topics/reorder/batch', verifyToken, checkPermission('TOPICS_MANAGE'), async (req: Request, res: Response) => {
    const { topics } = req.body;
    if (!topics || !Array.isArray(topics)) return res.status(400).json({ status: 'error', message: 'Invalid topics data' });

    const dbClient = await pool.connect();
    try {
        await dbClient.query('BEGIN');

        // Step 1: Move all to temporary negative values to avoid UNIQUE constraint violation during swap
        for (const t of topics) {
            await dbClient.query(`UPDATE topics SET topic_sort = $1 WHERE topic_id = $2`, [-(t.topic_sort + 1000), t.topic_id]);
        }

        // Step 2: Set final positive values
        for (const t of topics) {
            await dbClient.query(`UPDATE topics SET topic_sort = $1 WHERE topic_id = $2`, [t.topic_sort, t.topic_id]);
        }

        await dbClient.query('COMMIT');
        res.json({ status: 'success', message: 'บันทึกลำดับหัวข้อเรียบร้อยแล้ว' });
    } catch (err: any) {
        await dbClient.query('ROLLBACK');
        console.error('❌ Reorder Topics Error:', err);
        // Return a more descriptive error if it's a unique constraint violation
        if (err.code === '23505') {
            return res.status(400).json({ status: 'error', message: 'ไม่สามารถเปลี่ยนลำดับได้เนื่องจากลำดับซ้ำซ้อนกับรายการอื่น' });
        }
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    } finally {
        dbClient.release();
    }
});

// Endpoint ดึงข้อมูลผู้ใช้งาน
router.get('/core/users', verifyToken, checkPermission('USERS_VIEW'), async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const offset = (page - 1) * limit;
    const search = (req.query.search as string || '').trim();
    const roleId = req.query.roleId as string || '';
    const userStId = req.query.userStId as string || '';

    try {
        const whereConditions: string[] = [];
        const params: any[] = [];
        let pIndex = 1;

        if (search) {
            whereConditions.push(`(
                TRIM(u.first_name || ' ' || u.last_name) ILIKE $${pIndex} OR 
                u.username ILIKE $${pIndex}
            )`);
            params.push(`%${search}%`);
            pIndex++;
        }

        if (roleId) {
            whereConditions.push(`u.role_id = $${pIndex}`);
            params.push(roleId);
            pIndex++;
        }

        if (userStId) {
            whereConditions.push(`u.user_st_id = $${pIndex}`);
            params.push(userStId);
            pIndex++;
        }

        const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

        const countResult = await pool.query(`SELECT COUNT(*) FROM users u ${whereClause}`, params);
        const total = parseInt(countResult.rows[0].count);

        const result = await pool.query(
            `SELECT u.user_id, u.first_name, u.last_name, u.username, r.role_name, us.user_st_name, creator.username AS created_by_username, TO_CHAR(u.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at 
             FROM users u 
             LEFT JOIN roles r ON u.role_id = r.role_id 
             LEFT JOIN user_status us ON u.user_st_id = us.user_st_id 
             LEFT JOIN users creator ON u.created_by = creator.user_id 
             ${whereClause}
             ORDER BY u.created_at DESC
             LIMIT $${pIndex} OFFSET $${pIndex + 1}`,
            [...params, limit, offset]
        );
        res.json({ data: result.rows, total });
    } catch (err) {
        console.error('❌ DB Select Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

const validatePasswordPolicy = (pwd: string): { valid: boolean; message?: string } => {
    if (!pwd || typeof pwd !== 'string') {
        return { valid: false, message: 'กรุณากรอกรหัสผ่าน' };
    }
    if (pwd.length < 6 || pwd.length > 25) {
        return { valid: false, message: 'รหัสผ่านต้องมีความยาวระหว่าง 6 - 25 ตัวอักษร' };
    }
    if (/[\u0E00-\u0E7F]/.test(pwd)) {
        return { valid: false, message: 'รหัสผ่านต้องไม่มีตัวอักษรภาษาไทย' };
    }
    const hasLetter = /[a-zA-Z]/.test(pwd);
    const hasNumberOrSpecial = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd);
    if (!hasLetter || !hasNumberOrSpecial) {
        return { valid: false, message: 'รหัสผ่านต้องประกอบด้วยตัวอักษรภาษาอังกฤษคู่กับตัวเลขหรือสัญลักษณ์พิเศษ' };
    }
    return { valid: true };
};

router.post('/core/users', verifyToken, checkPermission('USERS_MANAGE'), async (req: Request, res: Response) => {
    const { first_name, last_name, username, password, role, status } = req.body;
    if (!role || !status) return res.status(400).json({ status: 'error', message: 'กรุณาเลือกบทบาทและสถานะ' });

    const pwdCheck = validatePasswordPolicy(password);
    if (!pwdCheck.valid) {
        return res.status(400).json({ status: 'error', message: pwdCheck.message });
    }

    try {
        const rr = await pool.query(`SELECT role_id FROM roles WHERE role_name = $1`, [role]);
        const sr = await pool.query(`SELECT user_st_id FROM user_status WHERE user_st_name = $1`, [status]);

        if (rr.rows.length === 0 || sr.rows.length === 0) {
            return res.status(400).json({ status: 'error', message: 'ข้อมูลบทบาทหรือสถานะไม่ถูกต้อง' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await pool.query(`INSERT INTO users (first_name, last_name, username, password, role_id, user_st_id, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [first_name, last_name, username, hashedPassword, rr.rows[0].role_id, sr.rows[0].user_st_id, (req as any).user.userId]);
        res.json({ status: 'success', message: 'เพิ่มผู้ใช้งานสำเร็จ' });
    } catch (err: any) {
        if (err.code === '23505') return res.status(400).json({ status: 'error', message: 'ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น' });
        console.error('❌ Create User Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint อัปเดตข้อมูลผู้ใช้งาน
router.put('/core/users/:id', verifyToken, checkPermission('USERS_MANAGE'), async (req: Request, res: Response) => {
    const { first_name, last_name, username, password, role, status } = req.body;
    if (!role || !status) return res.status(400).json({ status: 'error', message: 'กรุณาเลือกบทบาทและสถานะ' });

    const targetUserId = parseInt(String(req.params.id), 10);

    try {
        const userCheck = await pool.query(`SELECT role_id, user_st_id FROM users WHERE user_id = $1`, [targetUserId]);
        if (userCheck.rows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'ไม่พบข้อมูลผู้ใช้งาน' });
        }

        const currentUser = userCheck.rows[0];

        const rr = await pool.query(`SELECT role_id FROM roles WHERE role_name = $1`, [role]);
        const sr = await pool.query(`SELECT user_st_id FROM user_status WHERE user_st_name = $1`, [status]);

        if (rr.rows.length === 0 || sr.rows.length === 0) {
            return res.status(400).json({ status: 'error', message: 'ข้อมูลบทบาทหรือสถานะไม่ถูกต้อง' });
        }

        const newRoleId = rr.rows[0].role_id;
        const newUserStId = sr.rows[0].user_st_id;

        const isCurrentlyActiveAdmin = currentUser.role_id === 1 && currentUser.user_st_id === 1;
        const willBeActiveAdmin = newRoleId === 1 && newUserStId === 1;

        if (isCurrentlyActiveAdmin && !willBeActiveAdmin) {
            const activeAdminCountRes = await pool.query(
                `SELECT COUNT(*) FROM users WHERE role_id = 1 AND user_st_id = 1`
            );
            const activeAdminCount = parseInt(activeAdminCountRes.rows[0].count, 10);
            if (activeAdminCount <= 1) {
                return res.status(400).json({
                    status: 'error',
                    message: 'ต้องมีผู้ดูแลระบบสถานะปกติอย่างน้อย 1 คน'
                });
            }
        }

        let q = `UPDATE users SET first_name=$1, last_name=$2, username=$3, role_id=$4, user_st_id=$5`;
        let p = [first_name, last_name, username, newRoleId, newUserStId];
        if (password) {
            const isAlreadyHashed = typeof password === 'string' && (password.startsWith('$2a$') || password.startsWith('$2b$'));
            if (!isAlreadyHashed) {
                const pwdCheck = validatePasswordPolicy(password);
                if (!pwdCheck.valid) {
                    return res.status(400).json({ status: 'error', message: pwdCheck.message });
                }
            }
            const hashedPassword = isAlreadyHashed ? password : await bcrypt.hash(password, 10);
            q += `, password=$6`;
            p.push(hashedPassword);
        }
        q += ` WHERE user_id=$${p.length + 1}`; p.push(targetUserId);
        await pool.query(q, p);
        res.json({ status: 'success', message: 'อัปเดตข้อมูลผู้ใช้งานเรียบร้อยแล้ว' });
    } catch (err: any) {
        if (err.code === '23505') return res.status(400).json({ status: 'error', message: 'ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น' });
        console.error('❌ Update User Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ลบผู้ใช้งาน
router.delete('/core/users/:id', verifyToken, checkPermission('USERS_MANAGE'), async (req: Request, res: Response) => {
    const targetUserId = parseInt(String(req.params.id), 10);
    const currentUserId = (req as any).user.userId;

    if (targetUserId === currentUserId) {
        return res.status(400).json({ status: 'error', message: 'ไม่สามารถลบบัญชีของตนเองที่กำลังใช้งานอยู่ได้' });
    }

    try {
        const userCheck = await pool.query(`SELECT role_id, user_st_id FROM users WHERE user_id = $1`, [targetUserId]);
        if (userCheck.rows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'ไม่พบข้อมูลผู้ใช้งาน' });
        }

        const targetUser = userCheck.rows[0];

        if (targetUser.role_id === 1 && targetUser.user_st_id === 1) {
            const activeAdminCountRes = await pool.query(
                `SELECT COUNT(*) FROM users WHERE role_id = 1 AND user_st_id = 1`
            );
            const activeAdminCount = parseInt(activeAdminCountRes.rows[0].count, 10);
            if (activeAdminCount <= 1) {
                return res.status(400).json({
                    status: 'error',
                    message: 'ต้องมีผู้ดูแลระบบสถานะปกติอย่างน้อย 1 คน'
                });
            }
        }

        await pool.query(`DELETE FROM users WHERE user_id = $1`, [targetUserId]);
        res.json({ status: 'success', message: 'ลบผู้ใช้เรียบร้อยแล้ว' });
    } catch (err) {
        console.error('❌ Delete User Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint เปลี่ยนรหัสผ่านผู้ใช้งาน
router.post('/core/auth/change-password', verifyToken, async (req: Request, res: Response) => {
    const userId = (req as any).user.userId;
    const { current_password, new_password, confirm_password } = req.body;

    if (!current_password || !new_password || !confirm_password) {
        return res.status(400).json({ status: 'error', message: 'กรุณากรอกข้อมูลให้ครบถ้วนทุกช่อง' });
    }

    if (new_password !== confirm_password) {
        return res.status(400).json({ status: 'error', message: 'รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน' });
    }

    if (new_password === current_password) {
        return res.status(400).json({ status: 'error', message: 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม' });
    }

    const pwdCheck = validatePasswordPolicy(new_password);
    if (!pwdCheck.valid) {
        return res.status(400).json({ status: 'error', message: pwdCheck.message });
    }

    try {
        const userRes = await pool.query(`SELECT user_id, password FROM users WHERE user_id = $1`, [userId]);
        if (userRes.rows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'ไม่พบข้อมูลผู้ใช้งาน' });
        }
        const user = userRes.rows[0];
        let isMatch = false;
        if (user.password && (user.password.startsWith('$2a$') || user.password.startsWith('$2b$'))) {
            isMatch = await bcrypt.compare(current_password, user.password);
        } else {
            isMatch = (user.password === current_password);
        }

        if (!isMatch) {
            return res.status(400).json({ status: 'error', message: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' });
        }

        const hashedPassword = await bcrypt.hash(new_password, 10);
        await pool.query(
            `UPDATE users SET password = $1 WHERE user_id = $2`,
            [hashedPassword, userId]
        );

        res.json({ status: 'success', message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' });
    } catch (err) {
        console.error('❌ Change Password Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงข้อมูลสถานะผู้ใช้งาน
router.get('/user-status', verifyToken, checkPermission('USERS_VIEW'), async (_req: Request, res: Response) => {
    try {
        const result = await pool.query(`SELECT user_st_id, user_st_name FROM user_status ORDER BY user_st_sort`);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงข้อมูลบทบาท
router.get('/roles', verifyToken, checkPermission('USERS_VIEW'), async (_req: Request, res: Response) => {
    try {
        const result = await pool.query(`SELECT role_id, role_name FROM roles ORDER BY role_sort`);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงข้อมูลสิทธิ์
router.get('/core/permissions', verifyToken, checkPermission('PERMISSIONS_VIEW'), async (_req: Request, res: Response) => {
    try {
        const result = await pool.query(`SELECT perm_id, perm_key, perm_name, perm_group FROM permissions ORDER BY perm_id ASC`);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงข้อมูลสิทธิ์แต่ละบทบาท
router.get('/core/role-permissions', verifyToken, checkPermission('PERMISSIONS_VIEW'), async (_req: Request, res: Response) => {
    try {
        const result = await pool.query(`SELECT role_id, perm_id FROM role_permissions`);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint อัปเดตสิทธิ์แต่ละบทบาท
router.post('/core/role-permissions', verifyToken, checkPermission('PERMISSIONS_MANAGE'), async (req: Request, res: Response) => {
    const { mappings } = req.body; // mappings: { role_id: number, perm_id: number }[]
    const dbClient = await pool.connect();
    try {
        await dbClient.query('BEGIN');

        const nonAdminMappings = (mappings || []).filter((m: any) => m.role_id !== 1);

        await dbClient.query(`DELETE FROM role_permissions WHERE role_id != 1`);

        if (nonAdminMappings.length > 0) {
            const values: any[] = [];
            const placeholders = nonAdminMappings.map((m: any, i: number) => {
                values.push(m.role_id, m.perm_id);
                return `($${i * 2 + 1}, $${i * 2 + 2})`;
            }).join(', ');

            await dbClient.query(`INSERT INTO role_permissions (role_id, perm_id) VALUES ${placeholders}`, values);
        }

        await dbClient.query('COMMIT');
        res.json({ status: 'success', message: 'บันทึกการกำหนดสิทธิ์สำเร็จ' });
    } catch (err) {
        await dbClient.query('ROLLBACK');
        console.error('❌ Update Permissions Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    } finally {
        dbClient.release();
    }
});

// Endpoint เข้าสู่ระบบ
router.post('/login', async (req: Request, res: Response) => {
    const { username, password } = req.body;
    try {
        const result = await pool.query(
            `SELECT u.*, r.role_name, us.user_st_name FROM users u 
             JOIN roles r ON u.role_id = r.role_id 
             JOIN user_status us ON u.user_st_id = us.user_st_id
             WHERE u.username = $1`, [username]
        );
        if (result.rows.length === 0) {
            return res.status(401).json({ status: 'error', message: 'Invalid Credentials' });
        }
        const user = result.rows[0];

        let isMatch = false;
        if (user.password && (user.password.startsWith('$2a$') || user.password.startsWith('$2b$'))) {
            isMatch = await bcrypt.compare(password, user.password);
        } else {
            if (user.password === password) {
                isMatch = true;
                try {
                    const newHash = await bcrypt.hash(password, 10);
                    await pool.query(`UPDATE users SET password = $1 WHERE user_id = $2`, [newHash, user.user_id]);
                } catch (e) {
                    console.error('❌ Auto-migration password hash error:', e);
                }
            }
        }

        if (!isMatch) {
            return res.status(401).json({ status: 'error', message: 'Invalid Credentials' });
        }

        if (user.user_st_id !== 1) {
            const statusName = user.user_st_name || 'ระงับ';
            return res.status(403).json({
                status: 'error',
                message: `บัญชีนี้ถูก${statusName} กรุณาติดต่อผู้ดูแลระบบ`,
                statusName: statusName
            });
        }

        const perms = await pool.query(
            `SELECT p.perm_key FROM permissions p 
             JOIN role_permissions rp ON p.perm_id = rp.perm_id 
             WHERE rp.role_id = $1`,
            [user.role_id]
        );
        const permissions = perms.rows.map(r => r.perm_key);

        await pool.query(`UPDATE users SET last_login = NOW() AT TIME ZONE 'Asia/Bangkok' WHERE user_id = $1`, [user.user_id]);
        const token = jwt.sign({ userId: user.user_id, roleId: user.role_id }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ status: 'success', token, user: { id: user.user_id, username: user.username, firstName: user.first_name, lastName: user.last_name, roleId: user.role_id, role_name: user.role_name, permissions } });
    } catch (err) {
        console.error('❌ Login Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

//  Endpoint ดึงข้อมูลงานที่มอบหมาย (Staff)
router.get('/core/tasks', verifyToken, async (req: Request, res: Response) => {
    const userId = (req as any).user.userId;
    const roleId = (req as any).user.roleId;
    const isAdmin = roleId === 1;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 4;
    const offset = (page - 1) * limit;
    const search = (req.query.search as string || '').trim();
    const statusFilter = req.query.status as string || ''; // 'in_progress', 'reviewing', 'completed', 'all'
    const topicId = req.query.topic_id as string || '';

    try {
        let whereClause = isAdmin
            ? `WHERE rt.assigned_to IS NOT NULL AND req.parent_req_id IS NULL`
            : `WHERE rt.assigned_to = $1 AND req.parent_req_id IS NULL`;
        const params: any[] = isAdmin ? [] : [userId];
        let pIndex = isAdmin ? 1 : 2;

        if (statusFilter === 'in_progress') {
            whereClause += ` AND req.req_st_id IN (3, 6)`;
        } else if (statusFilter === 'reviewing') {
            whereClause += ` AND req.req_st_id = 4`;
        } else if (statusFilter === 'completed') {
            whereClause += ` AND req.req_st_id = 5`;
        }

        if (topicId) {
            whereClause += ` AND req.topic_id = $${pIndex}`;
            params.push(topicId);
            pIndex++;
        }

        if (search) {
            const cleanSearch = search.replace(/^#/, '');
            whereClause += ` AND (
                CAST(req.req_id AS TEXT) ILIKE $${pIndex} OR 
                TRIM(req.first_name || ' ' || req.last_name) ILIKE $${pIndex} OR 
                req.location ILIKE $${pIndex}
            )`;
            params.push(`%${cleanSearch}%`);
            pIndex++;
        }

        const countResult = await pool.query(`SELECT COUNT(*) FROM requests req JOIN request_tasks rt ON req.req_id = rt.req_id ${whereClause}`, params);
        const total = parseInt(countResult.rows[0].count);

        const statsCondition = isAdmin
            ? `rt.assigned_to IS NOT NULL AND req.parent_req_id IS NULL`
            : `rt.assigned_to = $1 AND req.parent_req_id IS NULL`;
        const statsParams = isAdmin ? [] : [userId];

        const statsRes = await pool.query(
            `SELECT 
                COUNT(CASE WHEN req.req_st_id IN (3, 6) THEN 1 END) AS in_progress_count,
                COUNT(CASE WHEN req.req_st_id = 6 THEN 1 END) AS rework_count,
                COUNT(CASE WHEN req.req_st_id = 4 THEN 1 END) AS reviewing_count,
                COUNT(CASE WHEN req.req_st_id = 5 THEN 1 END) AS completed_count,
                COUNT(*) AS total_assigned
             FROM requests req 
             JOIN request_tasks rt ON req.req_id = rt.req_id
             WHERE ${statsCondition}`,
            statsParams
        );

        const result = await pool.query(
            `SELECT req.req_id, req.channel, req.req_st_id, t.topic_name AS topic, req.details, req.location,
                    rt.submission_note, rt.rework_note,
                    TO_CHAR(rt.submitted_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS submitted_at,
                    TO_CHAR(rt.reworked_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS reworked_at,
                    TO_CHAR(req.incident_date, 'YYYY-MM-DD') AS incident_date, req.incident_time, rs.req_st_name AS status,
                    TO_CHAR(req.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at,
                    TO_CHAR(req.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS updated_at,
                    req.first_name, req.last_name, req.phone, req.latitude, req.longitude,
                    NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') AS full_name,
                    aia.ai_reason, aia.ai_confidence, req.parent_req_id, rt.assigned_to,
                    (SELECT COUNT(*)::int FROM request_images WHERE req_id = req.req_id AND COALESCE(image_type, 'BEFORE') = 'BEFORE') AS before_images_count,
                    (SELECT COUNT(*)::int FROM request_images WHERE req_id = req.req_id AND image_type = 'AFTER') AS after_images_count
             FROM requests req
             JOIN request_tasks rt ON req.req_id = rt.req_id
             LEFT JOIN topics t ON req.topic_id = t.topic_id
             LEFT JOIN request_status rs ON req.req_st_id = rs.req_st_id
             LEFT JOIN request_ai_audits aia ON req.req_id = aia.req_id
             ${whereClause}
             ORDER BY req.created_at DESC
             LIMIT $${pIndex} OFFSET $${pIndex + 1}`,
            [...params, limit, offset]
        );

        res.json({
            status: 'success',
            data: result.rows,
            total,
            stats: {
                inProgress: parseInt(statsRes.rows[0]?.in_progress_count || '0'),
                rework: parseInt(statsRes.rows[0]?.rework_count || '0'),
                reviewing: parseInt(statsRes.rows[0]?.reviewing_count || '0'),
                completed: parseInt(statsRes.rows[0]?.completed_count || '0'),
                totalAssigned: parseInt(statsRes.rows[0]?.total_assigned || '0')
            }
        });
    } catch (err) {
        console.error('❌ DB Select My Tasks Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

//  Endpoint ส่งมอบงาน (Staff)
router.post('/core/tasks/:id/complete', verifyToken, async (req: Request, res: Response) => {
    const requestId = req.params.id;
    const userId = (req as any).user.userId;
    const { repair_notes, completion_images } = req.body;

    // Server-side Validation
    if (!repair_notes || !repair_notes.trim()) {
        return res.status(400).json({ status: 'error', message: 'กรุณาระบุรายละเอียดผลการแก้ไขงานของช่าง' });
    }

    if (repair_notes.trim().length > 255) {
        return res.status(400).json({ status: 'error', message: 'รายละเอียดบันทึกการแก้ไขต้องมีความยาวไม่เกิน 255 ตัวอักษร' });
    }

    if (!Array.isArray(completion_images) || completion_images.length === 0) {
        return res.status(400).json({ status: 'error', message: 'กรุณาแนบรูปภาพผลงานหลังแก้ไขงานอย่างน้อย 1 รูป' });
    }

    if (completion_images.length > 3) {
        return res.status(400).json({ status: 'error', message: 'สามารถแนบรูปภาพผลงานหลังแก้ไขงานได้สูงสุด 3 รูป' });
    }

    try {
        const reqCheck = await pool.query(
            `SELECT req.req_id, rt.assigned_to, req.user_id, req.channel, req.req_st_id, t.topic_name AS topic, rs.req_st_name AS current_status
             FROM requests req
             LEFT JOIN request_tasks rt ON req.req_id = rt.req_id
             LEFT JOIN topics t ON req.topic_id = t.topic_id
             LEFT JOIN request_status rs ON req.req_st_id = rs.req_st_id
             WHERE req.req_id = $1`,
            [requestId]
        );

        if (reqCheck.rows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'Task Not Found' });
        }

        const task = reqCheck.rows[0];

        // Check permission (must be assigned staff or Admin)
        const isAdmin = (req as any).user.roleId === 1;
        if (!isAdmin && task.assigned_to !== userId) {
            return res.status(403).json({ status: 'error', message: 'คุณไม่ได้เป็นผู้รับผิดชอบงานนี้' });
        }

        if (Array.isArray(completion_images)) {
            if (completion_images.length > 3) {
                return res.status(400).json({ status: 'error', message: 'สามารถแนบรูปภาพผลงานได้สูงสุด 3 รูปเท่านั้น' });
            }
            for (const img of completion_images) {
                if (typeof img === 'string' && img.length > 7 * 1024 * 1024) {
                    return res.status(400).json({ status: 'error', message: 'รูปภาพแต่ละรูปต้องมีขนาดไม่เกิน 5 MB' });
                }
            }
        }

        const cleanSubmissionNote = repair_notes && typeof repair_notes === 'string' && repair_notes.trim().length > 0 ? repair_notes.trim() : null;

        await pool.query(
            `UPDATE requests 
             SET req_st_id = 4, 
                 updated_at = NOW() AT TIME ZONE 'Asia/Bangkok'
             WHERE req_id = $1 OR (parent_req_id = $1 AND req_st_id != 2)`,
            [requestId]
        );

        await pool.query(
            `INSERT INTO request_tasks (req_id, submission_note, rework_note, submitted_at)
             SELECT req_id, $1, NULL, NOW() AT TIME ZONE 'Asia/Bangkok'
             FROM requests
             WHERE req_id = $2 OR (parent_req_id = $2 AND req_st_id != 2)
             ON CONFLICT (req_id) DO UPDATE SET
                 submission_note = EXCLUDED.submission_note,
                 rework_note = NULL,
                 submitted_at = EXCLUDED.submitted_at`,
            [cleanSubmissionNote, requestId]
        );

        await pool.query(
            `DELETE FROM request_images WHERE req_id = $1 AND image_type = 'AFTER'`,
            [requestId]
        );

        // Save completion photos if attached
        if (Array.isArray(completion_images) && completion_images.length > 0) {
            for (const imageData of completion_images) {
                if (imageData) {
                    await pool.query(
                        `INSERT INTO request_images (req_id, image_data, image_type) VALUES ($1, $2, 'AFTER')`,
                        [requestId, imageData]
                    );
                }
            }
        }

        await logActivity(pool, {
            reqId: String(requestId),
            actionType: 'SUBMIT',
            fromStatusId: task.req_st_id,
            toStatusId: 4,
            assignedTo: task.assigned_to,
            actorId: userId,
            note: repair_notes?.trim() ? `ส่งมอบงาน : ${repair_notes.trim()}` : 'ส่งมอบงาน'
        });


        res.json({ status: 'success', message: 'ส่งมอบงานเรียบร้อยแล้ว' });
    } catch (err) {
        console.error('❌ DB Complete Task Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint ดึงข้อมูลงาน (Manager)
router.get('/core/manager/tasks', verifyToken, checkPermission('MANAGER_VIEW'), async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const offset = (page - 1) * limit;
        const search = (req.query.search as string)?.trim() || '';
        const statusFilter = req.query.status as string; // '4', '6', '5', 'all'
        const topicId = req.query.topic_id as string;

        let whereClause = `WHERE req.parent_req_id IS NULL`;
        let params: any[] = [];
        let pIndex = 1;

        if (statusFilter && statusFilter !== 'all') {
            whereClause += ` AND req.req_st_id = $${pIndex}`;
            params.push(parseInt(statusFilter));
            pIndex++;
        } else {
            whereClause += ` AND req.req_st_id IN (4, 6, 5)`;
        }

        if (topicId) {
            whereClause += ` AND req.topic_id = $${pIndex}`;
            params.push(parseInt(topicId));
            pIndex++;
        }

        if (search) {
            const cleanSearch = search.replace(/^#/, '');
            whereClause += ` AND (
                CAST(req.req_id AS TEXT) ILIKE $${pIndex} OR 
                TRIM(req.first_name || ' ' || req.last_name) ILIKE $${pIndex} OR 
                t.topic_name ILIKE $${pIndex} OR
                req.details ILIKE $${pIndex} OR
                req.location ILIKE $${pIndex} OR
                TRIM(su.first_name || ' ' || su.last_name) ILIKE $${pIndex} OR
                su.username ILIKE $${pIndex} OR
                rt.submission_note ILIKE $${pIndex}
            )`;
            params.push(`%${cleanSearch}%`);
            pIndex++;
        }

        const countResult = await pool.query(
            `SELECT COUNT(*) 
             FROM requests req 
             LEFT JOIN request_tasks rt ON req.req_id = rt.req_id
             LEFT JOIN topics t ON req.topic_id = t.topic_id
             LEFT JOIN users su ON rt.assigned_to = su.user_id
             ${whereClause}`,
            params
        );
        const total = parseInt(countResult.rows[0].count);

        // Stats Summary for Manager
        const statsRes = await pool.query(
            `SELECT 
                COUNT(CASE WHEN req_st_id = 4 THEN 1 END)::int AS pending_count,
                COUNT(CASE WHEN req_st_id = 6 THEN 1 END)::int AS rework_count,
                COUNT(CASE WHEN req_st_id = 5 THEN 1 END)::int AS approved_count
             FROM requests 
             WHERE parent_req_id IS NULL`
        );

        const result = await pool.query(
            `SELECT req.req_id, req.channel, req.req_st_id, t.topic_name AS topic, req.details, req.location,
                    rt.submission_note, rt.rework_note,
                    TO_CHAR(rt.submitted_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS submitted_at,
                    TO_CHAR(rt.reworked_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS reworked_at,
                    TO_CHAR(req.incident_date, 'YYYY-MM-DD') AS incident_date, req.incident_time, rs.req_st_name AS status,
                    TO_CHAR(req.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at,
                    TO_CHAR(req.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS updated_at,
                    req.first_name, req.last_name, req.phone, req.latitude, req.longitude,
                    NULLIF(TRIM(req.first_name || ' ' || req.last_name), '') AS full_name,
                    rt.assigned_to,
                    CASE 
                        WHEN su.user_id IS NOT NULL THEN NULLIF(TRIM(su.first_name || ' ' || su.last_name), '')
                        WHEN rt.assigned_to IS NOT NULL OR rt.assigned_at IS NOT NULL OR req.req_st_id IN (3, 4, 5, 6) THEN 'เจ้าหน้าที่'
                        ELSE NULL 
                    END AS assigned_full_name,
                    (SELECT COUNT(*)::int FROM requests WHERE parent_req_id = req.req_id AND req_st_id != 2) AS duplicate_count,
                    (SELECT COUNT(*)::int FROM request_images WHERE req_id = req.req_id AND COALESCE(image_type, 'BEFORE') = 'BEFORE') AS before_images_count,
                    (SELECT COUNT(*)::int FROM request_images WHERE req_id = req.req_id AND image_type = 'AFTER') AS after_images_count
             FROM requests req
             LEFT JOIN request_tasks rt ON req.req_id = rt.req_id
             LEFT JOIN topics t ON req.topic_id = t.topic_id
             LEFT JOIN request_status rs ON req.req_st_id = rs.req_st_id
             LEFT JOIN users su ON rt.assigned_to = su.user_id
             ${whereClause}
             ORDER BY req.created_at DESC
             LIMIT $${pIndex} OFFSET $${pIndex + 1}`,
            [...params, limit, offset]
        );

        res.json({
            status: 'success',
            data: result.rows,
            total,
            stats: {
                pending: statsRes.rows[0]?.pending_count || 0,
                rework: statsRes.rows[0]?.rework_count || 0,
                approved: statsRes.rows[0]?.approved_count || 0
            }
        });
    } catch (err) {
        console.error('❌ DB Manager Tasks Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

// Endpoint อนุมัติ/ส่งกลับแก้ไข (Manager)
router.post('/core/manager/tasks/:id/review', verifyToken, checkPermission('MANAGER_MANAGE'), async (req: Request, res: Response) => {
    const requestId = req.params.id;
    const { action, rework_note } = req.body; // action: 'APPROVE' | 'REWORK'
    const userId = (req as any).user.userId || (req as any).user.user_id;

    if (!['APPROVE', 'REWORK'].includes(action)) {
        return res.status(400).json({ status: 'error', message: 'Invalid review action' });
    }

    try {
        const checkReq = await pool.query(
            `SELECT req.req_id, req.user_id, rt.assigned_to, req.req_st_id, t.topic_name AS topic
             FROM requests req
             LEFT JOIN request_tasks rt ON req.req_id = rt.req_id
             LEFT JOIN topics t ON req.topic_id = t.topic_id
             WHERE req.req_id = $1`,
            [requestId]
        );

        if (checkReq.rows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'Not Found' });
        }

        const currentTask = checkReq.rows[0];

        if (action === 'APPROVE') {
            await pool.query(
                `UPDATE requests 
                 SET req_st_id = 5, 
                     updated_at = NOW() AT TIME ZONE 'Asia/Bangkok'
                 WHERE req_id = $1 OR (parent_req_id = $1 AND req_st_id != 2)`,
                [requestId]
            );

            await pool.query(
                `INSERT INTO request_tasks (req_id, rework_note, completed_at)
                 SELECT req_id, NULL, NOW() AT TIME ZONE 'Asia/Bangkok'
                 FROM requests
                 WHERE req_id = $1 OR (parent_req_id = $1 AND req_st_id != 2)
                 ON CONFLICT (req_id) DO UPDATE SET
                     rework_note = NULL,
                     completed_at = EXCLUDED.completed_at`,
                [requestId]
            );

            await logActivity(pool, {
                reqId: String(requestId),
                actionType: 'APPROVE',
                fromStatusId: currentTask.req_st_id,
                toStatusId: 5,
                assignedTo: currentTask.assigned_to,
                actorId: userId,
                note: 'หัวหน้าอนุมัติปิดงานเรียบร้อย'
            });

            if (currentTask?.user_id) {
                try {
                    const flexMessage = statusUpdateFlex(currentTask.topic || '', 5, String(requestId));
                    await client.pushMessage({ to: currentTask.user_id, messages: [flexMessage] });
                } catch (lineErr: any) {
                    console.warn(`⚠️ Could not send LINE to user ${currentTask.user_id} :`, lineErr?.message || lineErr);
                }
            }

            const children = await pool.query(`SELECT user_id, t.topic_name AS topic, req_id FROM requests req LEFT JOIN topics t ON req.topic_id = t.topic_id WHERE parent_req_id = $1 AND req.req_st_id != 2`, [requestId]);
            for (const child of children.rows) {
                if (child.user_id) {
                    try {
                        const childFlex = statusUpdateFlex(child.topic || '', 5, child.req_id);
                        await client.pushMessage({ to: child.user_id, messages: [childFlex] });
                    } catch (lineErr: any) {
                        console.warn(`⚠️ Could not send LINE to child user ${child.user_id} :`, lineErr?.message || lineErr);
                    }
                }
            }

            return res.json({ status: 'success', message: 'อนุมัติปิดงานเรียบร้อยแล้ว' });
        } else if (action === 'REWORK') {
            const cleanReworkNote = rework_note && typeof rework_note === 'string' ? rework_note.trim() : '';
            if (!cleanReworkNote) {
                return res.status(400).json({ status: 'error', message: 'กรุณาระบุเหตุผลและสิ่งที่ต้องการให้ช่างแก้ไขเพิ่มเติม' });
            }

            await pool.query(
                `UPDATE requests 
                 SET req_st_id = 6, 
                     updated_at = NOW() AT TIME ZONE 'Asia/Bangkok'
                 WHERE req_id = $1 OR (parent_req_id = $1 AND req_st_id != 2)`,
                [requestId]
            );

            await pool.query(
                `INSERT INTO request_tasks (req_id, rework_note, reworked_at)
                 SELECT req_id, $1, NOW() AT TIME ZONE 'Asia/Bangkok'
                 FROM requests
                 WHERE req_id = $2 OR (parent_req_id = $2 AND req_st_id != 2)
                 ON CONFLICT (req_id) DO UPDATE SET
                     rework_note = EXCLUDED.rework_note,
                     reworked_at = EXCLUDED.reworked_at`,
                [cleanReworkNote, requestId]
            );

            await logActivity(pool, {
                reqId: String(requestId),
                actionType: 'REWORK',
                fromStatusId: currentTask.req_st_id,
                toStatusId: 6,
                assignedTo: currentTask.assigned_to,
                actorId: userId,
                note: `ส่งกลับแก้ไข : ${cleanReworkNote}`
            });

            if (currentTask.assigned_to) {
                try {
                    const staffLineRes = await pool.query(`SELECT line_user_id FROM users WHERE user_id = $1`, [currentTask.assigned_to]);
                    const staffLineId = staffLineRes.rows[0]?.line_user_id;
                    if (staffLineId) {
                        const reworkFlex = staffTaskReworkFlex(
                            String(requestId),
                            currentTask.topic || '-',
                            cleanReworkNote
                        );
                        await client.pushMessage({
                            to: staffLineId,
                            messages: [reworkFlex]
                        });
                    }
                } catch (lineErr: any) {
                    console.warn(`⚠️ Could not send rework LINE to staff :`, lineErr?.message || lineErr);
                }
            }

            return res.json({ status: 'success', message: 'ส่งกลับให้ช่างแก้ไขเรียบร้อยแล้ว' });
        }
    } catch (err) {
        console.error('❌ DB Manager Review Error:', err);
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
    }
});

export default router;

