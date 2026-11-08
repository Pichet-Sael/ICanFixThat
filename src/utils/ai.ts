import { GoogleGenerativeAI } from '@google/generative-ai';


export interface AIRequestData {
    req_id?: string;
    details: string;
    images: string[]; // Base64 strings
}

export const checkDuplicateWithAI = async (newRequest: AIRequestData, candidates: AIRequestData[]): Promise<{ isDuplicate: boolean; originalId: string | null; reason: string; confidenceScore: number; usedModel: string | null }> => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.warn('⚠️ GEMINI_API_KEY not found in .env');
        return { isDuplicate: false, originalId: null, reason: 'AI Check skipped: API Key missing', confidenceScore: 0, usedModel: null };
    }

    try {
        console.log('🤖 Calling AI Duplicate Auditor (Gemini)');
        const genAI = new GoogleGenerativeAI(apiKey);
        const candidateModels = [
            'gemini-3.8-flash',
            'gemini-3.5-flash',
            'gemini-flash-latest',
            'gemini-3.5-flash-lite',
            'gemini-flash-lite-latest'
        ];

        let prompt = `คุณคือผู้เชี่ยวชาญด้านการตรวจสอบและคัดกรองปัญหาเรื่องร้องเรียนซ้ำ (Duplicate Auditor)\n`;
        prompt += `หน้าที่ของคุณคือเปรียบเทียบภาพและข้อความ "เรื่องร้องเรียนใหม่" กับ "เรื่องที่มีอยู่แล้ว" เพื่อหาจุดที่ซ้ำซ้อน\n`;
        prompt += `หากภาพและข้อความแสดงถึงความเสียหายในสถานที่เดียวกัน (แม้จะถ่ายคนละมุมหรือคนละเวลา) ให้ถือว่าเป็นเรื่องซ้ำ (DUPLICATE)\n\n`;
        
        prompt += `[เรื่องร้องเรียนใหม่]\nรายละเอียด: ${newRequest.details}\n\n`;
        prompt += `[เรื่องที่มีอยู่แล้วในระบบ]\n`;
        
        candidates.forEach((c, index) => {
            prompt += `${index + 1}. ID: ${c.req_id}, รายละเอียด: ${c.details}\n`;
        });

        prompt += `\nให้ตอบกลับเป็น JSON ในรูปแบบนี้เท่านั้น:\n`;
        prompt += `{\n  "decision": "DUPLICATE" หรือ "UNIQUE",\n  "originalId": string หรือ null,\n  "reasoning": "อธิบายเหตุผลสั้นๆ เป็นภาษาไทย",\n  "confidence_score": 0.0 - 1.0\n}`;
        prompt += `\nหมายเหตุ: "originalId" ต้องเป็น ID จากเรื่องที่มีอยู่แล้วที่ซ้ำกับเรื่องใหม่ หากไม่ซ้ำให้ใส่ null`;

        const parts: any[] = [prompt];

        // Add images for new request
        if (newRequest.images && newRequest.images.length > 0) {
            parts.push({ text: `[รูปภาพประกอบของเรื่องร้องเรียนใหม่]` });
            newRequest.images.forEach(img => {
                const mimeType = img.match(/data:(image\/\w+);base64,/)?.[1] || 'image/jpeg';
                parts.push({
                    inlineData: {
                        data: img.split(',')[1] || img,
                        mimeType: mimeType
                    }
                });
            });
        }

        // Add images for candidates
        candidates.forEach(c => {
            if (c.images && c.images.length > 0 && c.images[0]) {
                const mimeType = c.images[0].match(/data:(image\/\w+);base64,/)?.[1] || 'image/jpeg';
                parts.push({
                    text: `[รูปภาพประกอบของเรื่องร้องเรียนเดิม ID: ${c.req_id}]`
                });
                parts.push({
                    inlineData: {
                        data: c.images[0].split(',')[1] || c.images[0],
                        mimeType: mimeType
                    }
                });
            }
        });

        let result: any = null;
        let lastErr: any = null;
        let usedModel: string | null = null;

        for (const modelName of candidateModels) {
            try {
                const model = genAI.getGenerativeModel(
                    { 
                        model: modelName,
                        generationConfig: { responseMimeType: 'application/json' }
                    },
                    { timeout: 5000 }
                );
                result = await model.generateContent(parts);
                usedModel = modelName;
                break;
            } catch (err: any) {
                console.warn(`⚠️ Model [${modelName}] failed, trying fallback:`, err?.message?.split('\n')[0]);
                lastErr = err;
            }
        }

        if (!result && lastErr) {
            throw lastErr;
        }

        const response = await result.response;
        const text = response.text();
        const json = JSON.parse(text);
        
        return {
            isDuplicate: json.decision === 'DUPLICATE',
            originalId: json.originalId ? String(json.originalId).trim() : null,
            reason: json.reasoning,
            confidenceScore: json.confidence_score,
            usedModel
        };
    } catch (err: any) {
        console.error('❌ Gemini AI Error:', err);
        let errorReason = 'AI ตรวจสอบไม่สำเร็จ';
        if (err.status === 402 || err.message?.includes('depleted') || err.message?.includes('prepayment')) {
            errorReason = 'AI เครดิตหมด (402 Payment Required)';
        } else if (err.status === 429 || err.message?.includes('quota') || err.message?.includes('RESOURCE_EXHAUSTED')) {
            errorReason = 'AI ใช้งานเกินโควต้าชั่วคราว (429 Rate Limit Exceeded)';
        } else if (err.status === 403) {
            errorReason = 'AI ไม่ได้รับอนุญาต (403 Forbidden)';
        } else if (err.status === 500 || err.status === 503) {
            errorReason = 'AI ขัดข้องชั่วคราว (Service Unavailable)';
        }
        return { isDuplicate: false, originalId: null, reason: errorReason, confidenceScore: 0, usedModel: null };
    }
};
