
interface StatusConfigItem {
  title: string;
  subtitle: string;
  buttonLabel?: string;
  buttonColor?: string;
  isRating?: boolean;
}

export const DEFAULT_STATUS_CONFIG: StatusConfigItem = {
  title: 'อัปเดตสถานะเรื่องร้องเรียน',
  subtitle: 'เรื่องร้องเรียนของคุณมีความคืบหน้าใหม่',
  buttonLabel: 'ดูรายละเอียด',
  buttonColor: '#2563EB'
};

export const STATUS_CONFIG: Record<number, StatusConfigItem> = {
  1: {
    title: 'ได้รับเรื่องร้องเรียนแล้ว',
    subtitle: 'เรื่องของคุณถูกบันทึกเข้าสู่ระบบเรียบร้อยแล้ว',
    buttonLabel: 'ดูรายละเอียด',
    buttonColor: '#2563EB'
  },
  3: {
    title: 'กำลังดำเนินการแก้ไข',
    subtitle: 'เจ้าหน้าที่รับเรื่องและอยู่ระหว่างปฏิบัติงาน',
    buttonLabel: 'ดูรายละเอียด',
    buttonColor: '#2563EB'
  },
  5: {
    title: 'ดำเนินการเสร็จสิ้นแล้ว',
    subtitle: 'การแก้ไขเสร็จสมบูรณ์เรียบร้อย กรุณาให้คะแนน',
    buttonLabel: 'ให้คะแนน',
    buttonColor: '#2563EB',
    isRating: true
  },
  7: {
    title: 'เรื่องร้องเรียนถูกยกเลิก',
    subtitle: 'เรื่องร้องเรียนนี้สิ้นสุดการดำเนินงานแล้ว',
    buttonLabel: 'ดูรายละเอียด',
    buttonColor: '#2563EB'
  }
};

export const DUPLICATE_CONFIG = {
  autoMerged: {
    title: 'ตรวจพบเรื่องร้องเรียนซ้ำ',
    subtitle: 'ระบบรวมเรื่องเข้ากับรายการที่ซ้ำอัตโนมัติ',
    altText: (reqId?: string) => `ตรวจพบเรื่องร้องเรียนซ้ำ ${reqId ? `(${reqId})` : ''}`
  },
  pendingReview: {
    title: 'ได้รับเรื่องร้องเรียนแล้ว',
    subtitle: 'อยู่ระหว่างตรวจสอบความซ้ำซ้อนของเรื่องร้องเรียน',
    altText: (reqId?: string) => `ได้รับเรื่องร้องเรียนแล้ว ${reqId ? `(${reqId})` : ''}`
  },
  defaultAltText: (reqId?: string) => `ได้รับเรื่องร้องเรียนแล้ว ${reqId ? `(${reqId})` : ''}`
};

export const STATUS_UPDATE_CONFIG = {
  altText: 'อัปเดตสถานะเรื่องร้องเรียน'
};

export const RATING_CONFIG = {
  title: 'ขอบคุณสำหรับการประเมิน',
  subtitle: 'ความคิดเห็นของคุณช่วยพัฒนาการบริการให้ดีขึ้น',
  buttonLabel: 'ดูรายละเอียด',
  buttonColor: '#2563EB',
  altText: (reqId?: string) => `ขอบคุณสำหรับการให้คะแนน ${reqId ? `(${reqId})` : ''}`
};

export const STAFF_NOTIFICATION_CONFIG = {
  taskAssigned: {
    title: 'มีงานใหม่ได้รับมอบหมาย',
    subtitle: 'กรุณาตรวจสอบรายละเอียดและเข้าดำเนินการแก้ไข',
    buttonLabel: 'ดูรายละเอียด',
    buttonColor: '#2563EB',
    altText: (reqId: string, topic?: string) => `มีงานใหม่ได้รับมอบหมาย (${reqId}${topic ? ` - ${topic}` : ''})`
  },
  taskRework: {
    title: 'งานถูกส่งกลับให้แก้ไข',
    subtitle: 'หัวหน้าได้ตรวจสอบและแจ้งสิ่งที่ต้องแก้ไขเพิ่มเติม',
    reworkHeader: 'สิ่งที่ต้องแก้ไขเพิ่มเติม',
    buttonLabel: 'ดูรายละเอียด',
    buttonColor: '#2563EB',
    altText: (reqId: string, topic?: string) => `งานถูกส่งกลับให้แก้ไข (${reqId}${topic ? ` - ${topic}` : ''})`
  }
};

export const STEPPER_CONFIG = {
  headerTitle: 'ความคืบหน้า',
  step1Default: 'รอรับเรื่อง',
  step1Review: 'รอตรวจสอบ',
  step2: 'กำลังดำเนินการ',
  step3: 'เสร็จสิ้น',
  cancelReasonLabel: 'เหตุผล :',
  cancelDefaultReason: 'ไม่ได้ระบุเหตุผล'
};

export const createFlexHeader = ({
  title,
  subtitle
}: {
  title: string;
  subtitle?: string;
}) => {
  return {
    type: "box" as const,
    layout: "vertical" as const,
    paddingAll: "16px" as const,
    paddingBottom: "14px" as const,
    backgroundColor: "#2563EB",
    background: {
      type: "linearGradient" as const,
      angle: "135deg" as const,
      startColor: "#1E3A8A",
      endColor: "#2563EB"
    },
    contents: [
      {
        type: "text" as const,
        text: title,
        size: "lg" as const,
        weight: "bold" as const,
        color: "#FFFFFF",
        wrap: true as const
      },
      ...(subtitle ? [{
        type: "text" as const,
        text: subtitle,
        size: "xs" as const,
        color: "#E2E8F0",
        margin: "xs" as const,
        wrap: true as const
      }] : [])
    ]
  };
};

// Ticket ID Badge
export const createTicketPill = (reqId: string) => {
  return {
    type: "box" as const,
    layout: "horizontal" as const,
    backgroundColor: "#EFF6FF",
    borderColor: "#DBEAFE",
    borderWidth: "1px" as const,
    cornerRadius: "md" as const,
    paddingAll: "8px" as const,
    paddingStart: "12px" as const,
    paddingEnd: "12px" as const,
    alignItems: "center" as const,
    contents: [
      {
        type: "text" as const,
        text: "รหัสเรื่อง",
        size: "xxs" as const,
        color: "#3B82F6",
        weight: "bold" as const,
        flex: 4
      },
      {
        type: "text" as const,
        text: reqId,
        size: "sm" as const,
        color: "#1E40AF",
        weight: "bold" as const,
        flex: 6
      }
    ]
  };
};

// Info Card
export const createInfoCard = (rows: Array<{ label: string; value?: string | null; isBold?: boolean }>) => {
  const validRows = rows.filter(r => r && r.value && String(r.value).trim() !== '');
  if (validRows.length === 0) return null;

  return {
    type: "box" as const,
    layout: "vertical" as const,
    backgroundColor: "#F8FAFC",
    borderColor: "#F1F5F9",
    borderWidth: "1px" as const,
    cornerRadius: "md" as const,
    paddingAll: "12px" as const,
    contents: validRows.map((row, index) => ({
      type: "box" as const,
      layout: "horizontal" as const,
      margin: index === 0 ? ("none" as const) : ("sm" as const),
      contents: [
        {
          type: "text" as const,
          text: row.label,
          size: "xs" as const,
          color: "#64748B",
          flex: 4
        },
        {
          type: "text" as const,
          text: String(row.value),
          size: "xs" as const,
          color: "#0F172A",
          weight: row.isBold !== false ? ("bold" as const) : ("regular" as const),
          flex: 6,
          wrap: true as const
        }
      ]
    }))
  };
};

//  Progress Stepper
export const createFlexStepper = (statusId: number, isReview: boolean = false, cancelReason?: string) => {
  if (statusId === 7) {
    let displayReason = cancelReason || '';
    if (displayReason.startsWith('เจ้าหน้าที่ยกเลิกเรื่องร้องเรียน :')) {
      displayReason = displayReason.replace('เจ้าหน้าที่ยกเลิกเรื่องร้องเรียน :', '').trim();
    } else if (displayReason.startsWith('ยกเลิกเรื่อง :')) {
      displayReason = displayReason.replace('ยกเลิกเรื่อง :', '').trim();
    }

    return {
      type: "box" as const,
      layout: "vertical" as const,
      margin: "md" as const,
      backgroundColor: "#FEF2F2",
      borderColor: "#FECACA",
      borderWidth: "1px" as const,
      cornerRadius: "md" as const,
      paddingAll: "12px" as const,
      contents: [
        {
          type: "box" as const,
          layout: "horizontal" as const,
          spacing: "xs" as const,
          contents: [
            {
              type: "text" as const,
              text: STEPPER_CONFIG.cancelReasonLabel,
              size: "xs" as const,
              color: "#991B1B",
              weight: "bold" as const,
              flex: 0
            },
            {
              type: "text" as const,
              text: displayReason || STEPPER_CONFIG.cancelDefaultReason,
              size: "xs" as const,
              color: "#7F1D1D",
              wrap: true as const,
              flex: 1
            }
          ]
        }
      ]
    };
  }

  // 1 รอรับเรื่อง/รอตรวจสอบ, 2 กำลังดำเนินการ, 3 เสร็จสิ้น
  let step = 1;
  if (statusId === 5) {
    step = 3;
  } else if (statusId === 3 || statusId === 4 || statusId === 6) {
    step = 2;
  } else {
    step = 1;
  }

  const step1Title = isReview || statusId === 2 ? STEPPER_CONFIG.step1Review : STEPPER_CONFIG.step1Default;

  return {
    type: "box" as const,
    layout: "vertical" as const,
    backgroundColor: "#F8FAFC",
    borderColor: "#E2E8F0",
    borderWidth: "1px" as const,
    cornerRadius: "md" as const,
    paddingAll: "12px" as const,
    margin: "md" as const,
    contents: [
      {
        type: "box" as const,
        layout: "horizontal" as const,
        alignItems: "center" as const,
        contents: [
          {
            type: "text" as const,
            text: STEPPER_CONFIG.headerTitle,
            size: "xxs" as const,
            color: "#64748B",
            weight: "bold" as const,
            flex: 1
          }
        ]
      },
      {
        type: "box" as const,
        layout: "horizontal" as const,
        alignItems: "center" as const,
        margin: "md" as const,
        contents: [
          // Step 1
          {
            type: "box" as const,
            layout: "vertical" as const,
            width: "28px",
            height: "28px",
            cornerRadius: "14px" as const,
            backgroundColor: step >= 1 ? "#2563EB" : "#FFFFFF",
            borderColor: step === 1 ? "#93C5FD" : (step > 1 ? "#2563EB" : "#CBD5E1"),
            borderWidth: step === 1 ? ("2px" as const) : ("1px" as const),
            justifyContent: "center" as const,
            alignItems: "center" as const,
            contents: [
              {
                type: "image" as const,
                url: "https://img.icons8.com/material-outlined/48/ffffff/mail.png",
                size: "14px" as const,
                aspectRatio: "1:1" as const,
                aspectMode: "fit" as const
              }
            ]
          },
          // Line 1-2
          {
            type: "box" as const,
            layout: "vertical" as const,
            flex: 1,
            height: "4px",
            backgroundColor: step >= 2 ? "#2563EB" : "#E2E8F0",
            contents: []
          },
          // Step 2
          {
            type: "box" as const,
            layout: "vertical" as const,
            width: "28px",
            height: "28px",
            cornerRadius: "14px" as const,
            backgroundColor: step >= 2 ? "#2563EB" : "#FFFFFF",
            borderColor: step === 2 ? "#93C5FD" : (step > 2 ? "#2563EB" : "#CBD5E1"),
            borderWidth: step === 2 ? ("2px" as const) : ("1px" as const),
            justifyContent: "center" as const,
            alignItems: "center" as const,
            contents: [
              {
                type: "image" as const,
                url: step >= 2
                  ? "https://img.icons8.com/material-outlined/48/ffffff/wrench.png"
                  : "https://img.icons8.com/material-outlined/48/94a3b8/wrench.png",
                size: "14px" as const,
                aspectRatio: "1:1" as const,
                aspectMode: "fit" as const
              }
            ]
          },
          // Line 2-3
          {
            type: "box" as const,
            layout: "vertical" as const,
            flex: 1,
            height: "4px",
            backgroundColor: step >= 3 ? "#2563EB" : "#E2E8F0",
            contents: []
          },
          // Step 3
          {
            type: "box" as const,
            layout: "vertical" as const,
            width: "28px",
            height: "28px",
            cornerRadius: "14px" as const,
            backgroundColor: step >= 3 ? "#2563EB" : "#FFFFFF",
            borderColor: step === 3 ? "#93C5FD" : "#CBD5E1",
            borderWidth: step === 3 ? ("2px" as const) : ("1px" as const),
            justifyContent: "center" as const,
            alignItems: "center" as const,
            contents: [
              {
                type: "text" as const,
                text: "✓",
                size: "xs" as const,
                color: step >= 3 ? "#FFFFFF" : "#94A3B8",
                weight: "bold" as const,
                align: "center" as const
              }
            ]
          }
        ]
      },
      {
        type: "box" as const,
        layout: "horizontal" as const,
        margin: "sm" as const,
        contents: [
          {
            type: "text" as const,
            text: step1Title,
            size: "xxs" as const,
            color: step >= 1 ? "#1E40AF" : "#94A3B8",
            weight: step >= 1 ? ("bold" as const) : ("regular" as const),
            align: "start" as const,
            flex: 1
          },
          {
            type: "text" as const,
            text: STEPPER_CONFIG.step2,
            size: "xxs" as const,
            color: step >= 2 ? "#1E40AF" : "#94A3B8",
            weight: step >= 2 ? ("bold" as const) : ("regular" as const),
            align: "center" as const,
            flex: 1
          },
          {
            type: "text" as const,
            text: STEPPER_CONFIG.step3,
            size: "xxs" as const,
            color: step >= 3 ? "#1E40AF" : "#94A3B8",
            weight: step >= 3 ? ("bold" as const) : ("regular" as const),
            align: "end" as const,
            flex: 1
          }
        ]
      }
    ]
  };
};

//  Footer Button
export const createFlexFooter = ({
  buttonLabel,
  buttonUri,
  buttonColor = "#2563EB"
}: {
  buttonLabel: string;
  buttonUri: string;
  buttonColor?: string;
}) => {
  return {
    type: "box" as const,
    layout: "vertical" as const,
    paddingAll: "16px" as const,
    paddingTop: "4px" as const,
    spacing: "xs" as const,
    contents: [
      {
        type: "button" as const,
        style: "primary" as const,
        color: buttonColor,
        height: "sm" as const,
        action: {
          type: "uri" as const,
          label: buttonLabel,
          uri: buttonUri
        }
      }
    ]
  };
};

//  Request Flex
export const requestFlex = (
  displayName: string,
  topic: string,
  isDuplicate: boolean = false,
  statusId: number = 1,
  reqId?: string
) => {
  const isAutoMerged = isDuplicate && statusId !== 2;
  const isPendingReview = isDuplicate && statusId === 2;

  const baseConfig = STATUS_CONFIG[statusId] || DEFAULT_STATUS_CONFIG;

  let headerConfig = {
    title: baseConfig.title,
    subtitle: baseConfig.subtitle
  };
  let altText = DUPLICATE_CONFIG.defaultAltText(reqId);

  if (isAutoMerged) {
    headerConfig = {
      title: DUPLICATE_CONFIG.autoMerged.title,
      subtitle: DUPLICATE_CONFIG.autoMerged.subtitle
    };
    altText = DUPLICATE_CONFIG.autoMerged.altText(reqId);
  } else if (isPendingReview) {
    headerConfig = {
      title: DUPLICATE_CONFIG.pendingReview.title,
      subtitle: DUPLICATE_CONFIG.pendingReview.subtitle
    };
    altText = DUPLICATE_CONFIG.pendingReview.altText(reqId);
  }

  const trackingUri = `https://liff.line.me/${process.env.TRACKING_LIFF_ID}${reqId ? `?req_id=${reqId}` : ''}`;

  const infoCard = createInfoCard([
    { label: "ผู้แจ้ง", value: displayName },
    { label: "หมวดหมู่", value: topic }
  ]);

  return {
    type: "flex" as const,
    altText,
    contents: {
      type: "bubble" as const,
      header: createFlexHeader(headerConfig),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "md" as const,
        contents: [
          ...(reqId ? [createTicketPill(reqId)] : []),
          ...(infoCard ? [infoCard] : []),
          createFlexStepper(statusId, isPendingReview)
        ]
      },
      footer: createFlexFooter({
        buttonLabel: baseConfig.buttonLabel || "ดูรายละเอียด",
        buttonUri: trackingUri,
        buttonColor: baseConfig.buttonColor || "#2563EB"
      })
    }
  };
};

//  Status Update Flex
export const statusUpdateFlex = (
  topic: string,
  statusId: number,
  reqId?: string | number,
  staffName?: string,
  cancelReason?: string
) => {
  const reqIdStr = reqId ? String(reqId) : undefined;
  const config = STATUS_CONFIG[statusId] || DEFAULT_STATUS_CONFIG;
  const altText = STATUS_UPDATE_CONFIG.altText;

  const buttonLabel = config.buttonLabel || "ดูรายละเอียด";
  const buttonColor = config.buttonColor || "#2563EB";
  const trackingUri = config.isRating
    ? `https://liff.line.me/${process.env.TRACKING_LIFF_ID}?mode=rating&req_id=${reqIdStr}`
    : `https://liff.line.me/${process.env.TRACKING_LIFF_ID}${reqIdStr ? `?req_id=${reqIdStr}` : ''}`;

  const headerConfig = {
    title: config.title,
    subtitle: config.subtitle
  };

  const infoCard = createInfoCard([
    { label: "เรื่อง", value: topic },
    ...(staffName ? [{ label: "ผู้รับผิดชอบ", value: staffName }] : [])
  ]);

  return {
    type: "flex" as const,
    altText,
    contents: {
      type: "bubble" as const,
      header: createFlexHeader(headerConfig),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "md" as const,
        contents: [
          ...(reqIdStr ? [createTicketPill(reqIdStr)] : []),
          ...(infoCard ? [infoCard] : []),
          createFlexStepper(statusId, statusId === 2, cancelReason)
        ]
      },
      footer: createFlexFooter({
        buttonLabel,
        buttonUri: trackingUri,
        buttonColor
      })
    }
  };
};

// Rating Flex
export const ratingFlex = (rating: number, reqId?: string, topic?: string) => {
  const numericRating = Math.min(Math.max(Number(rating) || 5, 1), 5);
  const trackingUri = `https://liff.line.me/${process.env.TRACKING_LIFF_ID}${reqId ? `?req_id=${reqId}` : ''}`;
  const infoCard = topic ? createInfoCard([{ label: "เรื่อง", value: topic }]) : null;

  return {
    type: "flex" as const,
    altText: RATING_CONFIG.altText(reqId),
    contents: {
      type: "bubble" as const,
      header: createFlexHeader({
        title: RATING_CONFIG.title,
        subtitle: RATING_CONFIG.subtitle
      }),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "md" as const,
        contents: [
          ...(reqId ? [createTicketPill(reqId)] : []),
          {
            type: "box" as const,
            layout: "vertical" as const,
            backgroundColor: "#FFFBEB",
            borderColor: "#FDE68A",
            borderWidth: "1px" as const,
            cornerRadius: "md" as const,
            paddingAll: "14px" as const,
            alignItems: "center" as const,
            spacing: "xs" as const,
            contents: [
              {
                type: "text" as const,
                text: "⭐".repeat(numericRating),
                size: "xl" as const,
                align: "center" as const
              },
              {
                type: "text" as const,
                text: `${numericRating} / 5 ดาว`,
                size: "sm" as const,
                color: "#B45309",
                weight: "bold" as const,
                align: "center" as const
              }
            ]
          },
          ...(infoCard ? [infoCard] : [])
        ]
      },
      footer: createFlexFooter({
        buttonLabel: RATING_CONFIG.buttonLabel,
        buttonUri: trackingUri,
        buttonColor: RATING_CONFIG.buttonColor
      })
    }
  };
};

// Staff Task Flex
export const staffTaskAssignedFlex = (
  reqId: string,
  topic: string,
  location?: string,
  details?: string
) => {
  const portalUri = `${process.env.APP_BASE_URL || 'https://icanfixthat.onrender.com'}/tasks`;
  const config = STAFF_NOTIFICATION_CONFIG.taskAssigned;

  const infoCard = createInfoCard([
    { label: "หมวดหมู่", value: topic },
    ...(location ? [{ label: "สถานที่", value: location }] : []),
    ...(details ? [{ label: "รายละเอียด", value: details }] : [])
  ]);

  return {
    type: "flex" as const,
    altText: config.altText(reqId, topic),
    contents: {
      type: "bubble" as const,
      header: createFlexHeader({
        title: config.title,
        subtitle: config.subtitle
      }),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "md" as const,
        contents: [
          createTicketPill(reqId),
          ...(infoCard ? [infoCard] : [])
        ]
      },
      footer: createFlexFooter({
        buttonLabel: config.buttonLabel,
        buttonUri: portalUri,
        buttonColor: config.buttonColor
      })
    }
  };
};

// Staff Task Rework Flex
export const staffTaskReworkFlex = (
  reqId: string,
  topic: string,
  reworkNote: string
) => {
  const portalUri = `${process.env.APP_BASE_URL || 'https://icanfixthat.onrender.com'}/tasks`;
  const config = STAFF_NOTIFICATION_CONFIG.taskRework;

  const infoCard = createInfoCard([
    { label: "หมวดหมู่", value: topic }
  ]);

  return {
    type: "flex" as const,
    altText: config.altText(reqId, topic),
    contents: {
      type: "bubble" as const,
      header: createFlexHeader({
        title: config.title,
        subtitle: config.subtitle
      }),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "md" as const,
        contents: [
          createTicketPill(reqId),
          ...(infoCard ? [infoCard] : []),
          {
            type: "box" as const,
            layout: "vertical" as const,
            backgroundColor: "#FFF7ED",
            borderColor: "#FED7AA",
            borderWidth: "1px" as const,
            cornerRadius: "md" as const,
            paddingAll: "12px" as const,
            spacing: "xs" as const,
            contents: [
              {
                type: "box" as const,
                layout: "horizontal" as const,
                alignItems: "center" as const,
                spacing: "xs" as const,
                contents: [
                  {
                    type: "text" as const,
                    text: config.reworkHeader,
                    size: "xs" as const,
                    color: "#C2410C",
                    weight: "bold" as const
                  }
                ]
              },
              {
                type: "text" as const,
                text: reworkNote,
                size: "xs" as const,
                color: "#7C2D12",
                wrap: true as const,
                margin: "xs" as const
              }
            ]
          }
        ]
      },
      footer: createFlexFooter({
        buttonLabel: config.buttonLabel,
        buttonUri: portalUri,
        buttonColor: config.buttonColor
      })
    }
  };
};

// FAQ Menu Flex
export const createFaqMenuFlex = () => {
  return {
    type: "flex" as const,
    altText: "คำถามที่พบบ่อย",
    contents: {
      type: "bubble" as const,
      header: createFlexHeader({
        title: "คำถามที่พบบ่อย",
        subtitle: "เลือกดูคำถามที่พบบ่อย"
      }),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "md" as const,
        contents: [
          {
            type: "text" as const,
            text: "เลือกหัวข้อที่ต้องการสอบถาม",
            size: "xs" as const,
            weight: "bold" as const,
            color: "#64748B"
          },
          // วิธีแจ้งเรื่องร้องเรียน
          {
            type: "box" as const,
            layout: "horizontal" as const,
            backgroundColor: "#F8FAFC",
            borderColor: "#E2E8F0",
            borderWidth: "1px" as const,
            cornerRadius: "md" as const,
            paddingAll: "12px" as const,
            alignItems: "center" as const,
            action: {
              type: "message" as const,
              label: "วิธีแจ้งเรื่องร้องเรียน",
              text: "เมนู : วิธีแจ้งเรื่องร้องเรียน"
            },
            contents: [
              {
                type: "text" as const,
                text: "📝",
                size: "md" as const,
                flex: 0
              },
              {
                type: "box" as const,
                layout: "vertical" as const,
                margin: "md" as const,
                flex: 1,
                contents: [
                  {
                    type: "text" as const,
                    text: "วิธีแจ้งเรื่องร้องเรียน",
                    size: "xs" as const,
                    weight: "bold" as const,
                    color: "#1E293B"
                  },
                  {
                    type: "text" as const,
                    text: "ขั้นตอนการส่งเรื่องผ่าน LINE OA",
                    size: "xxs" as const,
                    color: "#64748B"
                  }
                ]
              },
              {
                type: "text" as const,
                text: "›",
                size: "lg" as const,
                color: "#94A3B8",
                align: "end" as const,
                flex: 0
              }
            ]
          },
          // วิธีติดตามสถานะ
          {
            type: "box" as const,
            layout: "horizontal" as const,
            backgroundColor: "#F8FAFC",
            borderColor: "#E2E8F0",
            borderWidth: "1px" as const,
            cornerRadius: "md" as const,
            paddingAll: "12px" as const,
            alignItems: "center" as const,
            action: {
              type: "message" as const,
              label: "วิธีติดตามสถานะ",
              text: "เมนู : วิธีติดตามสถานะ"
            },
            contents: [
              {
                type: "text" as const,
                text: "🔍",
                size: "md" as const,
                flex: 0
              },
              {
                type: "box" as const,
                layout: "vertical" as const,
                margin: "md" as const,
                flex: 1,
                contents: [
                  {
                    type: "text" as const,
                    text: "วิธีติดตามสถานะเรื่องร้องเรียน",
                    size: "xs" as const,
                    weight: "bold" as const,
                    color: "#1E293B"
                  },
                  {
                    type: "text" as const,
                    text: "ตรวจสอบขั้นตอนและผลงานช่าง",
                    size: "xxs" as const,
                    color: "#64748B"
                  }
                ]
              },
              {
                type: "text" as const,
                text: "›",
                size: "lg" as const,
                color: "#94A3B8",
                align: "end" as const,
                flex: 0
              }
            ]
          },
          // ระยะเวลาดำเนินการ
          {
            type: "box" as const,
            layout: "horizontal" as const,
            backgroundColor: "#F8FAFC",
            borderColor: "#E2E8F0",
            borderWidth: "1px" as const,
            cornerRadius: "md" as const,
            paddingAll: "12px" as const,
            alignItems: "center" as const,
            action: {
              type: "message" as const,
              label: "ระยะเวลาดำเนินการ",
              text: "เมนู : ระยะเวลาดำเนินการ"
            },
            contents: [
              {
                type: "text" as const,
                text: "⏱️",
                size: "md" as const,
                flex: 0
              },
              {
                type: "box" as const,
                layout: "vertical" as const,
                margin: "md" as const,
                flex: 1,
                contents: [
                  {
                    type: "text" as const,
                    text: "ระยะเวลาดำเนินการแก้ไข",
                    size: "xs" as const,
                    weight: "bold" as const,
                    color: "#1E293B"
                  },
                  {
                    type: "text" as const,
                    text: "ปัญหาทั่วไป / โครงสร้างใช้เวลากี่วัน",
                    size: "xxs" as const,
                    color: "#64748B"
                  }
                ]
              },
              {
                type: "text" as const,
                text: "›",
                size: "lg" as const,
                color: "#94A3B8",
                align: "end" as const,
                flex: 0
              }
            ]
          },
          // ผู้จัดทำระบบ
          {
            type: "box" as const,
            layout: "horizontal" as const,
            backgroundColor: "#F8FAFC",
            borderColor: "#E2E8F0",
            borderWidth: "1px" as const,
            cornerRadius: "md" as const,
            paddingAll: "12px" as const,
            alignItems: "center" as const,
            action: {
              type: "message" as const,
              label: "ผู้จัดทำระบบ",
              text: "เมนู : ผู้จัดทำระบบ"
            },
            contents: [
              {
                type: "text" as const,
                text: "🧑‍💼",
                size: "md" as const,
                flex: 0
              },
              {
                type: "box" as const,
                layout: "vertical" as const,
                margin: "md" as const,
                flex: 1,
                contents: [
                  {
                    type: "text" as const,
                    text: "ผู้จัดทำระบบ",
                    size: "xs" as const,
                    weight: "bold" as const,
                    color: "#1E293B"
                  },
                  {
                    type: "text" as const,
                    text: "รายชื่อผู้พัฒนาระบบ",
                    size: "xxs" as const,
                    color: "#64748B"
                  }
                ]
              },
              {
                type: "text" as const,
                text: "›",
                size: "lg" as const,
                color: "#94A3B8",
                align: "end" as const,
                flex: 0
              }
            ]
          },
          {
            type: "text" as const,
            text: "* หากไม่มีในตัวเลือก สามารถพิมพ์สอบถามได้เลย",
            size: "xxs" as const,
            color: "#94A3B8",
            wrap: true as const
          }
        ]
      }
    }
  };
};

// FAQ How To Report Flex
export const createFaqHowToReportFlex = (reportUri?: string) => {
  return {
    type: "flex" as const,
    altText: "วิธีแจ้งเรื่องร้องเรียน",
    contents: {
      type: "bubble" as const,
      header: createFlexHeader({
        title: "วิธีแจ้งเรื่องร้องเรียน",
        subtitle: "ขั้นตอนการส่งเรื่องผ่าน LINE OA"
      }),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "md" as const,
        contents: [
          {
            type: "box" as const,
            layout: "horizontal" as const,
            spacing: "sm" as const,
            contents: [
              {
                type: "text" as const,
                text: "1️⃣",
                size: "sm" as const,
                flex: 0
              },
              {
                type: "text" as const,
                text: "แตะที่ปุ่ม \"แจ้งเรื่องร้องเรียน\" บน Rich Menu ด้านล่าง",
                size: "xs" as const,
                color: "#334155",
                wrap: true as const,
                flex: 1
              }
            ]
          },
          {
            type: "box" as const,
            layout: "horizontal" as const,
            spacing: "sm" as const,
            contents: [
              {
                type: "text" as const,
                text: "2️⃣",
                size: "sm" as const,
                flex: 0
              },
              {
                type: "text" as const,
                text: "ถ่ายรูปปัญหา พร้อมระบุตำแหน่งพิกัด GPS",
                size: "xs" as const,
                color: "#334155",
                wrap: true as const,
                flex: 1
              }
            ]
          },
          {
            type: "box" as const,
            layout: "horizontal" as const,
            spacing: "sm" as const,
            contents: [
              {
                type: "text" as const,
                text: "3️⃣",
                size: "sm" as const,
                flex: 0
              },
              {
                type: "text" as const,
                text: "เลือกหมวดหมู่ปัญหา ระบุรายละเอียด แล้วกด \"ส่งเรื่องร้องเรียน\"",
                size: "xs" as const,
                color: "#334155",
                wrap: true as const,
                flex: 1
              }
            ]
          }
        ]
      },
      ...(reportUri ? {
        footer: {
          type: "box" as const,
          layout: "vertical" as const,
          paddingAll: "16px" as const,
          paddingTop: "0px" as const,
          contents: [
            {
              type: "button" as const,
              action: {
                type: "uri" as const,
                label: "เปิดหน้าแจ้งเรื่อง",
                uri: reportUri
              },
              style: "primary" as const,
              color: "#2563EB",
              height: "sm" as const
            }
          ]
        }
      } : {})
    }
  };
};

// FAQ Duration Flex
export const createFaqDurationFlex = () => {
  return {
    type: "flex" as const,
    altText: "ระยะเวลาดำเนินการแก้ไขปัญหา",
    contents: {
      type: "bubble" as const,
      header: createFlexHeader({
        title: "ระยะเวลาดำเนินการแก้ไข",
        subtitle: "ระยะเวลาโดยประมาณที่ใช้ในการแก้ไขปัญหา"
      }),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "md" as const,
        contents: [
          {
            type: "box" as const,
            layout: "vertical" as const,
            backgroundColor: "#F8FAFC",
            borderColor: "#E2E8F0",
            borderWidth: "1px" as const,
            cornerRadius: "md" as const,
            paddingAll: "12px" as const,
            spacing: "sm" as const,
            contents: [
              {
                type: "text" as const,
                text: "💡 ปัญหาทั่วไป เช่น ขยะ / ไฟฟ้าดับ",
                size: "xs" as const,
                weight: "bold" as const,
                color: "#1E293B"
              },
              {
                type: "text" as const,
                text: "ประมาณ 1 - 3 วันทำการ",
                size: "sm" as const,
                weight: "bold" as const,
                color: "#2563EB"
              }
            ]
          },
          {
            type: "box" as const,
            layout: "vertical" as const,
            backgroundColor: "#F8FAFC",
            borderColor: "#E2E8F0",
            borderWidth: "1px" as const,
            cornerRadius: "md" as const,
            paddingAll: "12px" as const,
            spacing: "sm" as const,
            contents: [
              {
                type: "text" as const,
                text: "🚧 ปัญหาโครงสร้าง เช่น ถนนชำรุด",
                size: "xs" as const,
                weight: "bold" as const,
                color: "#1E293B"
              },
              {
                type: "text" as const,
                text: "ประมาณ 3 - 7 วันทำการ",
                size: "sm" as const,
                weight: "bold" as const,
                color: "#2563EB"
              }
            ]
          },
          {
            type: "text" as const,
            text: "* ระยะเวลาขึ้นอยู่กับความยากง่ายและคิวงานของช่างผู้รับผิดชอบ",
            size: "xxs" as const,
            color: "#94A3B8",
            wrap: true as const
          }
        ]
      }
    }
  };
};

// FAQ Tracking Flex
export const createFaqTrackingFlex = (trackingUri?: string) => {
  return {
    type: "flex" as const,
    altText: "วิธีติดตามสถานะเรื่องร้องเรียน",
    contents: {
      type: "bubble" as const,
      header: createFlexHeader({
        title: "วิธีติดตามสถานะเรื่องร้องเรียน",
        subtitle: "ตรวจสอบความคืบหน้าได้ตลอด 24 ชั่วโมง"
      }),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "md" as const,
        contents: [
          {
            type: "box" as const,
            layout: "horizontal" as const,
            spacing: "sm" as const,
            contents: [
              {
                type: "text" as const,
                text: "1️⃣",
                size: "sm" as const,
                flex: 0
              },
              {
                type: "text" as const,
                text: "แตะที่ปุ่ม \"ติดตามสถานะ\" บน Rich Menu ด้านล่าง",
                size: "xs" as const,
                color: "#334155",
                wrap: true as const,
                flex: 1
              }
            ]
          },
          {
            type: "box" as const,
            layout: "horizontal" as const,
            spacing: "sm" as const,
            contents: [
              {
                type: "text" as const,
                text: "2️⃣",
                size: "sm" as const,
                flex: 0
              },
              {
                type: "text" as const,
                text: "เลือกเรื่องร้องเรียน เพื่อดูรายละเอียดและความคืบหน้า",
                size: "xs" as const,
                color: "#334155",
                wrap: true as const,
                flex: 1
              }
            ]
          },
          {
            type: "box" as const,
            layout: "horizontal" as const,
            spacing: "sm" as const,
            contents: [
              {
                type: "text" as const,
                text: "3️⃣",
                size: "sm" as const,
                flex: 0
              },
              {
                type: "text" as const,
                text: "เมื่อช่างดำเนินการเสร็จสิ้น จะสามารถดูรูปหลังแก้ไข และให้คะแนนความพึงพอใจได้",
                size: "xs" as const,
                color: "#334155",
                wrap: true as const,
                flex: 1
              }
            ]
          }
        ]
      },
      ...(trackingUri ? {
        footer: {
          type: "box" as const,
          layout: "vertical" as const,
          paddingAll: "16px" as const,
          paddingTop: "0px" as const,
          contents: [
            {
              type: "button" as const,
              action: {
                type: "uri" as const,
                label: "เปิดหน้าติดตามสถานะ",
                uri: trackingUri
              },
              style: "primary" as const,
              color: "#2563EB",
              height: "sm" as const
            }
          ]
        }
      } : {})
    }
  };
};

// FAQ Developers Flex
export const createFaqDevelopersFlex = () => {
  const developers = [
    { no: "1", name: "นายธนกฤต ทองไทย", info: "1650704180" },
    { no: "2", name: "นายวรพิณ ทองที", info: "1660702943" },
    { no: "3", name: "นายธีรภัทร แสวงดี", info: "1660703495" },
    { no: "4", name: "นายสุรเดช จะคะจู", info: "1660704097" },
    { no: "5", name: "นายพิเชฐ แซ่ล้อ", info: "1660704634" }
  ];

  return {
    type: "flex" as const,
    altText: "ผู้จัดทำระบบ",
    contents: {
      type: "bubble" as const,
      header: createFlexHeader({
        title: "ผู้จัดทำระบบ",
        subtitle: "ผู้พัฒนาระบบ ICanFixThat"
      }),
      body: {
        type: "box" as const,
        layout: "vertical" as const,
        paddingAll: "16px" as const,
        spacing: "sm" as const,
        contents: [
          ...developers.map((dev) => ({
            type: "box" as const,
            layout: "horizontal" as const,
            backgroundColor: "#F8FAFC",
            borderColor: "#E2E8F0",
            borderWidth: "1px" as const,
            cornerRadius: "md" as const,
            paddingAll: "10px" as const,
            alignItems: "center" as const,
            contents: [
              {
                type: "box" as const,
                layout: "vertical" as const,
                width: "28px",
                height: "28px",
                cornerRadius: "14px" as const,
                backgroundColor: "#EFF6FF",
                borderColor: "#DBEAFE",
                borderWidth: "1px" as const,
                justifyContent: "center" as const,
                alignItems: "center" as const,
                contents: [
                  {
                    type: "text" as const,
                    text: dev.no,
                    size: "xs" as const,
                    weight: "bold" as const,
                    color: "#2563EB",
                    align: "center" as const
                  }
                ]
              },
              {
                type: "box" as const,
                layout: "vertical" as const,
                margin: "md" as const,
                flex: 1,
                contents: [
                  {
                    type: "text" as const,
                    text: dev.name,
                    size: "xs" as const,
                    weight: "bold" as const,
                    color: "#1E293B",
                    wrap: true as const
                  },
                  {
                    type: "text" as const,
                    text: dev.info,
                    size: "xxs" as const,
                    color: "#64748B",
                    wrap: true as const
                  }
                ]
              }
            ]
          })),
          {
            type: "text" as const,
            text: "* นักศึกษาคณะเทคโนโลยีสารสนเทศและนวัตกรรม มหาวิทยาลัยกรุงเทพ",
            size: "xxs" as const,
            color: "#94A3B8",
            wrap: true as const,
            margin: "xs" as const
          }
        ]
      }
    }
  };
};

