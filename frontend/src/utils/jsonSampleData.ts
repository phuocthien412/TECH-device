// src/modules/cmp/utils/jsonSampleData.ts
// JSON Sample Data for Smart Import based on Device JSON Standard

export const JSON_SAMPLE_STRUCTURE = {
  "name": "HPE ProLiant DL380 Gen10",
  "general_info": {
    "Product": "HPE ProLiant DL380 Gen10",
    "Part Number": "P03686-B21\nP19177-B21",
    "Switch Type": "Managed Switch",
    "Network OS": "HPE Intelligent Management Center",
    "Routing / Switching": "Layer 2/3",
    "Description": "2U rack server with advanced management",
    "Product Type": "Server",
    "Brand": "HPE",
    "Price": "$2000 - $3000"
  },
  "specifications": [
    {
      "category": "Management",
      "attributes": [
        {
          "key": "Management",
          "value": "Web GUI, CLI, SNMP, REST API"
        },
        {
          "key": "Included Accessories",
          "value": "Power cord, rack mount kit, documentation"
        }
      ]
    },
    {
      "category": "Physical Properties",
      "attributes": [
        {
          "key": "Dimensions",
          "value": "86.9 x 448 x 660 mm (HxWxD)"
        },
        {
          "key": "Weight",
          "value": "16.2 kg"
        }
      ]
    },
    {
      "category": "Port Types",
      "attributes": [
        {
          "key": "LAN Ports",
          "value": "4x 1GbE"
        },
        {
          "key": "SFP+ Ports",
          "value": "2x 10GbE SFP+"
        },
        {
          "key": "Console Port",
          "value": "1x RJ45 Console"
        }
      ]
    },
    {
      "category": "Performance",
      "attributes": [
        {
          "key": "1000 Mb Latency",
          "value": "< 5 microseconds"
        },
        {
          "key": "Throughput",
          "value": "48 Gbps non-blocking"
        },
        {
          "key": "MAC Address Table Size",
          "value": "32K entries"
        }
      ]
    },
    {
      "category": "Electrical Characteristics",
      "attributes": [
        {
          "key": "Voltage",
          "value": "AC 100-240V"
        },
        {
          "key": "Maximum Power Consumption",
          "value": "500W"
        },
        {
          "key": "PoE power",
          "value": "370W PoE+ budget"
        }
      ]
    }
  ]
};

export const JSON_SAMPLE_ARRAY = [
  {
    "name": "Aruba 2530 Switch",
    "general_info": {
      "Product": "Aruba 2530 24G PoE+ Switch",
      "Part Number": "J9773A",
      "Product Type": "Switch",
      "Brand": "Aruba"
    },
    "specifications": [
      {
        "category": "Port Types",
        "attributes": [
          { "key": "LAN Ports", "value": "24x 1GbE" },
          { "key": "SFP+ Ports", "value": "4x SFP+" }
        ]
      }
    ]
  },
  {
    "name": "Cisco Catalyst Switch",
    "general_info": {
      "Product": "Cisco Catalyst 9300L-24T-4G",
      "Part Number": "C9300L-24T-4G-A",
      "Product Type": "Switch",
      "Brand": "Cisco"
    },
    "specifications": [
      {
        "category": "Port Types",
        "attributes": [
          { "key": "LAN Ports", "value": "24x 1GbE" },
          { "key": "SFP+ Ports", "value": "4x SFP+" }
        ]
      }
    ]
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
  "name": "Device Name",
  "general_info": {
    "Product": "Product Name (Required)",
    "Part Number": "SKU1\\nSKU2 (Optional)"
  },
  "specifications": [
    {
      "category": "Category Name",
      "attributes": [
        { "key": "Attribute Name", "value": "Attribute Value" }
      ]
    }
  ]
};

export function getMinimalJSONString(): string {
  return JSON.stringify(MINIMAL_JSON_STRUCTURE, null, 2);
}