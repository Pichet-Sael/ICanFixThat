import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET, pool } from './config.js';

// จำกัดขนาด JSON 1 Request = 10MB
export const jsonParser = express.json({ limit: '10mb' });

export const verifyToken = (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ status: 'error', message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
    }

    jwt.verify(token, JWT_SECRET, async (err: any, user: any) => {
        if (err) {
            return res.status(401).json({ status: 'error', message: 'เซสชันหมดอายุหรือโทเค็นไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่' });
        }

        try {
            const result = await pool.query(
                `SELECT u.user_id, u.role_id, u.user_st_id, us.user_st_name, r.role_name
                 FROM users u
                 LEFT JOIN user_status us ON u.user_st_id = us.user_st_id
                 LEFT JOIN roles r ON u.role_id = r.role_id
                 WHERE u.user_id = $1`,
                [user.userId]
            );

            if (result.rows.length === 0) {
                return res.status(401).json({ 
                    status: 'error', 
                    message: 'ไม่พบบัญชีผู้ใช้งานในระบบ'
                });
            }

            const dbUser = result.rows[0];

            if (dbUser.user_st_id !== 1 || dbUser.user_st_name !== 'ปกติ') {
                const statusName = dbUser.user_st_name || 'ระงับ';
                return res.status(401).json({ 
                    status: 'error', 
                    message: `บัญชีนี้ถูก${statusName} กรุณาติดต่อผู้ดูแลระบบ`,
                    statusName: statusName
                });
            }

            if (user.roleId !== undefined && Number(dbUser.role_id) !== Number(user.roleId)) {
                return res.status(401).json({ 
                    status: 'error', 
                    message: `บทบาทของคุณมีการเปลี่ยนแปลง กรุณาเข้าสู่ระบบใหม่อีกครั้ง`,
                    roleChanged: true,
                    newRoleName: dbUser.role_name
                });
            }

            (req as any).user = {
                ...user,
                userId: dbUser.user_id,
                roleId: Number(dbUser.role_id),
                userStId: Number(dbUser.user_st_id),
                userStName: dbUser.user_st_name
            };

            next();
        } catch (dbErr) {
            console.error('❌ Verify Token DB Error:', dbErr);
            res.status(500).json({ status: 'error', message: 'Internal Server Error' });
        }
    });
};

export const checkPermission = (permKeys: string | string[]) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        const user = (req as any).user;
        if (!user || user.userId === undefined || user.roleId === undefined) {
            return res.status(403).json({ status: 'error', message: 'ไม่พบข้อมูลสิทธิ์ผู้ใช้งาน' });
        }

        const keys = Array.isArray(permKeys) ? permKeys : [permKeys];

        try {
            const result = await pool.query(
                `SELECT 1 FROM role_permissions rp
                 JOIN permissions p ON rp.perm_id = p.perm_id
                 WHERE rp.role_id = $1 AND p.perm_key = ANY($2)`,
                [user.roleId, keys]
            );

            if (result.rows.length === 0) {
                const nameResult = await pool.query(
                    `SELECT perm_name FROM permissions WHERE perm_key = ANY($1)`,
                    [keys]
                );
                const names = nameResult.rows.map(r => r.perm_name);
                return res.status(403).json({ status: 'error', message: `คุณไม่มีสิทธิ์ ${names.join(' หรือ ')}` });
            }

            next();
        } catch (err) {
            console.error('❌ Permission Check DB Error:', err);
            res.status(500).json({ status: 'error', message: 'Internal Server Error' });
        }
    };
};
