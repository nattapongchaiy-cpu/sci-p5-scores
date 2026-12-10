/**
 * ระบบตรวจสอบการส่งงานและคะแนนเก็บ วิชาวิทยาศาสตร์ ป.5 (เทอม 2/2569)
 * ไฟล์: Code.gs (วางใน Google Apps Script ของไฟล์ Google Sheets "คะแนนเทอม2-69")
 */

const SPREADSHEET_ID = '1nhm8fqJrRcYzpW6_0UOBOPwaQ0JThMTWoSJDtdLJLRg';
const CLASS_SHEET_NAMES = ['501', '502', '503', '504', '505', '506', '507'];

const ASSIGNMENTS_CONFIG = [
  { index: 4,  unit: 5, unitName: 'หน่วยที่ 5', unitTitle: 'แหล่งน้ำและลมฟ้าอากาศ',   label: 'สอบ',   key: 'u5_exam',  maxScore: 15 },
  { index: 5,  unit: 5, unitName: 'หน่วยที่ 5', unitTitle: 'แหล่งน้ำและลมฟ้าอากาศ',   label: 'สมุด',  key: 'u5_book',  maxScore: 2 },
  { index: 6,  unit: 5, unitName: 'หน่วยที่ 5', unitTitle: 'แหล่งน้ำและลมฟ้าอากาศ',   label: 'กลุ่ม', key: 'u5_group', maxScore: 10 },
  { index: 7,  unit: 5, unitName: 'หน่วยที่ 5', unitTitle: 'แหล่งน้ำและลมฟ้าอากาศ',   label: 'คู่',   key: 'u5_pair',  maxScore: 5 },
  { index: 8,  unit: 5, unitName: 'หน่วยที่ 5', unitTitle: 'แหล่งน้ำและลมฟ้าอากาศ',   label: 'เดี่ยว', key: 'u5_solo',  maxScore: 5 },
  { index: 9,  unit: 6, unitName: 'หน่วยที่ 6', unitTitle: 'ดาวบนท้องฟ้า',             label: 'สอบ',   key: 'u6_exam',  maxScore: 10 },
  { index: 10, unit: 6, unitName: 'หน่วยที่ 6', unitTitle: 'ดาวบนท้องฟ้า',             label: 'สมุด',  key: 'u6_book',  maxScore: 3 },
  { index: 11, unit: 6, unitName: 'หน่วยที่ 6', unitTitle: 'ดาวบนท้องฟ้า',             label: 'กลุ่ม', key: 'u6_group', maxScore: 20 },
  { index: 12, unit: 6, unitName: 'หน่วยที่ 6', unitTitle: 'ดาวบนท้องฟ้า',             label: 'เดี่ยว', key: 'u6_solo',  maxScore: 5 },
  { index: 13, unit: 7, unitName: 'หน่วยที่ 7', unitTitle: 'สิ่งมีชีวิตกับสิ่งแวดล้อม', label: 'สอบ',   key: 'u7_exam',  maxScore: 15 },
  { index: 14, unit: 7, unitName: 'หน่วยที่ 7', unitTitle: 'สิ่งมีชีวิตกับสิ่งแวดล้อม', label: 'สมุด',  key: 'u7_book',  maxScore: 5 },
  { index: 15, unit: 7, unitName: 'หน่วยที่ 7', unitTitle: 'สิ่งมีชีวิตกับสิ่งแวดล้อม', label: 'กลุ่ม', key: 'u7_group', maxScore: 10 },
  { index: 16, unit: 7, unitName: 'หน่วยที่ 7', unitTitle: 'สิ่งมีชีวิตกับสิ่งแวดล้อม', label: 'เดี่ยว', key: 'u7_solo',  maxScore: 5 }
];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('ระบบตรวจสอบการส่งงานและคะแนนเก็บ | วิทยาศาสตร์ ป.5 เทอม 2/2569')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * อ่านข้อมูลคะแนนแบบเรียลไทม์จาก Google Sheets ทั้ง 7 ห้อง (501 - 507)
 * ใช้ getDisplayValues() เพื่อรักษารหัสนักเรียนที่ขึ้นต้นด้วยเลข 0 (เช่น 09700) ให้ครบถ้วน
 */
function getScoreData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
  const classes = [];
  const students = [];

  CLASS_SHEET_NAMES.forEach(function (sheetName) {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return;

    const lastRow = sheet.getLastRow();
    const lastCol = Math.max(sheet.getLastColumn(), 17);
    if (lastRow < 4) return;

    const values = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
    const roomNum = sheetName.slice(-1);
    const classLabel = 'ป.5/' + roomNum;
    const sheetTitle = (values[0] && values[0][0] ? String(values[0][0]).trim() : '') || ('คะแนนเก็บ เทอม 2 วิทยาศาสตร์ ' + classLabel);

    classes.push({
      id: sheetName,
      label: classLabel,
      title: sheetTitle
    });

    for (let r = 3; r < values.length; r++) {
      const row = values[r];
      const rawName = row[3] ? String(row[3]).trim() : '';
      if (!rawName) continue;

      const noInt = parseInt(String(row[0] || '').trim(), 10);
      if (isNaN(noInt)) continue;

      const scores = {};
      ASSIGNMENTS_CONFIG.forEach(function (a) {
        const raw = row[a.index] !== undefined && row[a.index] !== null ? String(row[a.index]).trim() : '';
        if (raw === '') {
          scores[a.key] = null;
        } else {
          const num = Number(raw);
          scores[a.key] = isNaN(num) ? raw : num;
        }
      });

      students.push({
        classId: sheetName,
        classLabel: classLabel,
        no: noInt,
        studentId: String(row[1] || '').trim(),
        gender: String(row[2] || '').trim(),
        name: rawName.replace(/\s+/g, ' '),
        scores: scores
      });
    }
  });

  return {
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    title: 'คะแนนเก็บ เทอม 2 วิชาวิทยาศาสตร์ ป.5 (ปีการศึกษา 2569)',
    updatedAt: new Date().toISOString(),
    assignments: ASSIGNMENTS_CONFIG,
    classes: classes,
    students: students
  };
}
