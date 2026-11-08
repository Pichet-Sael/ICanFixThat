import type { Request, Response } from 'express';
import { Router } from 'express';
import { middleware } from '@line/bot-sdk';
import type { WebhookEvent } from '@line/bot-sdk';
import { middlewareConfig, client } from '../config.js';
import {
  createFaqMenuFlex,
  createFaqHowToReportFlex,
  createFaqDurationFlex,
  createFaqTrackingFlex,
  createFaqDevelopersFlex
} from '../utils/flexMessage.js';

const router = Router();

// Webhook Endpoint ต่อกับ LINE
router.post('/', middleware(middlewareConfig), (req: Request, res: Response) => {
  const events: WebhookEvent[] = req.body.events || [];

  Promise.all(events.map(handleEvent))
    .then(() => res.status(200).send('OK'))
    .catch((err) => {
      console.error('❌ Webhook Error:', err);
      res.status(500).end();
    });
});

async function handleEvent(event: WebhookEvent) {
  if (event.type !== 'message' || event.message.type !== 'text' || !event.replyToken) {
    return null;
  }

  const userText = event.message.text.trim();
  const trackingUri = process.env.TRACKING_LIFF_ID ? `https://liff.line.me/${process.env.TRACKING_LIFF_ID}` : undefined;
  const reportUri = process.env.REQUEST_LIFF_ID ? `https://liff.line.me/${process.env.REQUEST_LIFF_ID}` : undefined;

  try {
    if (userText === 'เมนู : วิธีแจ้งเรื่องร้องเรียน') {
      await client.replyMessage({
        replyToken: event.replyToken,
        messages: [createFaqHowToReportFlex(reportUri)]
      });
      return null;
    }

    if (userText === 'เมนู : วิธีติดตามสถานะ') {
      await client.replyMessage({
        replyToken: event.replyToken,
        messages: [createFaqTrackingFlex(trackingUri)]
      });
      return null;
    }

    if (userText === 'เมนู : ระยะเวลาดำเนินการ') {
      await client.replyMessage({
        replyToken: event.replyToken,
        messages: [createFaqDurationFlex()]
      });
      return null;
    }

    if (userText === 'เมนู : ผู้จัดทำระบบ') {
      await client.replyMessage({
        replyToken: event.replyToken,
        messages: [createFaqDevelopersFlex()]
      });
      return null;
    }

    if (userText === 'เมนู : สอบถาม') {
      await client.replyMessage({
        replyToken: event.replyToken,
        messages: [createFaqMenuFlex()]
      });
      return null;
    }

    return null;
  } catch (err) {
    console.error('❌ Error replying message:', err);
  }

  return null;
}

export default router;
