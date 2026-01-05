// src/modules/cmp/utils/jsonSampleData.ts
// JSON Sample Data for Smart Import based on Device JSON Standard

export const JSON_SAMPLE_STRUCTURE = {
  "name": "Aruba 7220 (RW) Controller - CW0003106ARB",
  "brand": "Aruba",
  "category": "Controller",
  "specs": {
    "Contract ID": "CT-0001",
    "Deal Name": "SVTECH-RMIT",
    "End User": "RMIT",
    "Customer PIC": "Doan Thi Kim Anh",
    "Customer Email": "anh.doan@svtech.com.vn",
    "Customer Phone": "(84)702 303 490",
    "SI": "SVTech",
    "SI PIC": "Tran Thi B",
    "SI Email": "b@si.com",
    "SI Phone": "0912345678",
    "Distributor": "ELITE TECHNOLOGY JSC",
    "Distributor Email": "distributor@example.com",
    "Product Model": "Aruba 7220 (RW) Controller",
    "Serial Number": "CW0003106ARB",
    "Quantity": 1,
    "Service Level Agreement": "HPE 1Y PBS NBD Support EDU/R SVC - HPE Aruba 7220 Controller Supp",
    "Maintenance Year": "1Y",
    "SLA": "Next Businessday",
    "Start Date": "2025-01-01",
    "End Date": "2026-01-01",
    "Note": "Còn hạn"
  },
  "raw_data": {
    "contract": {
      "contract_id": "CT-0001",
      "enduser": "RMIT",
      "name_pic": "Doan Thi Kim Anh",
      "email": "anh.doan@svtech.com.vn",
      "phone": "(84)702 303 490",
      "si": "SVTech",
      "name_pic_si": "Tran Thi B",
      "email_si": "b@si.com",
      "phone_si": "0912345678",
      "distributor": "ELITE TECHNOLOGY JSC",
      "email_distributor": "distributor@example.com"
    }
  }
};

export const JSON_SAMPLE_ARRAY = [
  JSON_SAMPLE_STRUCTURE,
  {
    "name": "Aruba 7220 (RW) Controller - CW0003099ARB",
    "brand": "Aruba",
    "category": "Controller",
    "specs": {
      "Contract ID": "CT-0001",
      "Deal Name": "SVTECH-RMIT",
      "End User": "RMIT",
      "Product Model": "Aruba 7220 (RW) Controller",
      "Serial Number": "CW0003099ARB",
      "Quantity": 1,
      "Service Level Agreement": "HPE 1Y PBS NBD Support EDU/R SVC - HPE Aruba 7220 Controller Supp",
      "Maintenance Year": "1Y",
      "SLA": "Next Businessday",
      "Start Date": "2025-01-01",
      "End Date": "2026-01-01"
    }
  }
];

/**
 * Get formatted JSON sample as string
 */
export function getJSONSampleString(isArray = false): string {
  const sample = isArray ? JSON_SAMPLE_ARRAY : JSON_SAMPLE_STRUCTURE;
  return JSON.stringify(sample, null, 2);
}

/**
 * Get JSON sample with custom formatting
 */
export function getFormattedJSONSample(options?: {
  indent?: number;
  isArray?: boolean;
  compact?: boolean;
}): string {
  const { indent = 2, isArray = false, compact = false } = options || {};
  const sample = isArray ? JSON_SAMPLE_ARRAY : JSON_SAMPLE_STRUCTURE;

  if (compact) {
    return JSON.stringify(sample);
  }

  return JSON.stringify(sample, null, indent);
}

/**
 * Get minimal JSON structure for quick reference
 */
export const MINIMAL_JSON_STRUCTURE = {
  "name": "Product Model - Serial Number",
  "brand": "Aruba",
  "category": "Controller",
  "specs": {
    "Contract ID": "CT-XXXX",
    "Deal Name": "Deal name",
    "End User": "Customer name",
    "Product Model": "Model or Product",
    "Serial Number": "SN123456",
    "Quantity": 1,
    "Service Level Agreement": "SLA detail",
    "Maintenance Year": "1Y",
    "SLA": "Next Businessday",
    "Start Date": "2025-01-01",
    "End Date": "2026-01-01",
    "Note": ""
  }
};

export function getMinimalJSONString(): string {
  return JSON.stringify(MINIMAL_JSON_STRUCTURE, null, 2);
}
