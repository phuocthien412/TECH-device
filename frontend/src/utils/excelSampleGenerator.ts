// src/modules/cmp/utils/excelSampleGenerator.ts
// Excel Sample Generator based on Device JSON Standard
import { message } from 'antd';

type XlsxModule = typeof import('xlsx');

let xlsxModule: XlsxModule | null = null;

const loadXlsx = async (): Promise<XlsxModule> => {
  if (!xlsxModule) {
    xlsxModule = await import('xlsx');
  }
  return xlsxModule;
};

interface SampleDevice {
  name: string;
  fields: Record<string, string>;
}

interface CategoryData {
  name: string;
  fields: Array<{
    key: string;
    values: string[];
  }>;
}

/**
 * Device sample data following JSON Standard structure
 */
const SAMPLE_DEVICES: SampleDevice[] = [
  {
    name: 'Aruba Switch Example',
    fields: {
      'Product': 'Aruba 2530 24G PoE+ Switch',
      'Part Number': 'J9773A\nJ9774A',
      'Switch Type': 'L2 Switch',
      'Network OS': 'ArubaOS-Switch',
      'Routing / Switching': 'Layer 2',
      'Description': 'Managed PoE+ switch with web interface',
      'Product Type': 'Switch',
      'Brand': 'Aruba',
      'Price': '$500 - $700'
    }
  },
  {
    name: 'Aruba Switch Example',
    fields: {
      'Product': 'Aruba Catalyst 9300L-24T-4G',
      'Part Number': 'C9300L-24T-4G-A',
      'Switch Type': 'L3 Switch',
      'Network OS': 'Aruba IOS XE',
      'Routing / Switching': 'Layer 2/3',
      'Description': '24-port gigabit stackable switch',
      'Product Type': 'Switch',
      'Brand': 'Aruba',
      'Price': '$800 - $1200'
    }
  },
  {
    name: 'UniFi AP Example',
    fields: {
      'Product': 'UniFi Access Point WiFi 6 Pro',
      'Part Number': 'U6-Pro\nUA-Pro',
      'Switch Type': '',
      'Network OS': 'UniFi OS',
      'Routing / Switching': '',
      'Description': 'Wi-Fi 6 dual-band access point',
      'Product Type': 'Access Point',
      'Brand': 'Unifi',
      'Price': '$180 - $220'
    }
  }
];

/**
 * Specification categories with sample data
 */
const SPECIFICATION_CATEGORIES: CategoryData[] = [
  {
    name: 'Management',
    fields: [
      {
        key: 'Management',
        values: ['Web GUI, CLI, SNMP', 'Web GUI, CLI, NETCONF, RESTCONF', 'UniFi Network Controller']
      },
      {
        key: 'Included Accessories',
        values: ['Power cord, rack mount kit', 'Power cord, rack mount brackets', 'PoE injector, mounting kit']
      }
    ]
  },
  {
    name: 'Physical Properties',
    fields: [
      {
        key: 'Dimensions',
        values: ['440 x 260 x 44 mm', '445 x 280 x 44 mm', '196 x 196 x 35 mm']
      },
      {
        key: 'Weight',
        values: ['3.2 kg', '4.1 kg', '700 g']
      }
    ]
  },
  {
    name: 'Port Types',
    fields: [
      {
        key: 'LAN Ports',
        values: ['24x 1GbE', '24x 1GbE', '']
      },
      {
        key: 'Dual Personality Ports',
        values: ['', '4x SFP+/10GBASE-T', '']
      },
      {
        key: '1/2.5/5/10GbE',
        values: ['', '', '']
      },
      {
        key: 'SFP Ports',
        values: ['', '4x SFP+', '']
      },
      {
        key: 'SFP+ Ports',
        values: ['4x SFP+', '4x SFP+', '']
      },
      {
        key: 'Console Port',
        values: ['1x RJ45 Console', '1x USB-C Console', '']
      }
    ]
  },
  {
    name: 'Power Supplies',
    fields: [
      {
        key: 'Power supply slots',
        values: ['', '', '']
      },
      {
        key: 'Power supply requirements',
        values: ['AC 100-240V, 50-60Hz', 'AC 100-240V, 50-60Hz', 'PoE+ 48V DC']
      }
    ]
  },
  {
    name: 'Memory and Processor',
    fields: [
      {
        key: 'Memory and Processor',
        values: ['ARM Cortex A9, 512MB RAM', 'MIPS 1004Kc, 1GB RAM', 'ARM Cortex A53, 1GB RAM']
      },
      {
        key: 'Gigabit Module',
        values: ['Built-in gigabit switching', 'Built-in gigabit switching', '']
      },
      {
        key: 'Management Module',
        values: ['Integrated management processor', 'Integrated management processor', 'Integrated WiFi management']
      }
    ]
  },
  {
    name: 'Mounting',
    fields: [
      {
        key: 'Mounting',
        values: ['19-inch rack mount, desktop', '19-inch rack mount', 'Ceiling/wall mount']
      }
    ]
  },
  {
    name: 'Performance',
    fields: [
      {
        key: '1000 Mb Latency',
        values: ['< 5 microseconds', '< 4 microseconds', '']
      },
      {
        key: '10 Gbps Latency',
        values: ['< 3 microseconds', '< 2 microseconds', '']
      },
      {
        key: 'Throughput',
        values: ['48 Gbps non-blocking', '128 Gbps non-blocking', '']
      },
      {
        key: 'Switching Capacity',
        values: ['56 Gbps', '176 Gbps', '']
      },
      {
        key: 'MAC Address Table Size',
        values: ['16K entries', '32K entries', '']
      },
      {
        key: 'MACsec Capable Hardware',
        values: ['No', 'Yes, hardware-accelerated', '']
      }
    ]
  },
  {
    name: 'Electrical Characteristics',
    fields: [
      {
        key: 'Description',
        values: ['AC/DC Power specifications', 'AC/DC Power specifications', 'PoE power requirements']
      },
      {
        key: 'Voltage',
        values: ['AC 100-240V', 'AC 100-240V', '48V DC']
      },
      {
        key: 'Current',
        values: ['2.1A @ 120V', '3.5A @ 120V', '0.35A @ 48V']
      },
      {
        key: 'Frequency',
        values: ['50-60Hz', '50-60Hz', '']
      },
      {
        key: 'Maximum Power Consumption',
        values: ['185W', '215W', '16W']
      },
      {
        key: 'Maximum Heat Dissipation',
        values: ['631 BTU/hr', '734 BTU/hr', '55 BTU/hr']
      },
      {
        key: 'PoE power',
        values: ['185W PoE+ budget', '240W PoE+ budget', 'Powered by PoE+']
      },
      {
        key: 'Notes',
        values: ['Power varies with PoE load', 'Power consumption includes PoE', 'Requires 48V PoE+ injector']
      }
    ]
  }
];

/**
 * Generate CSV content for Excel sample file
 */
function generateSampleData(): string[][] {
  const data: string[][] = [];

  // Header row
  const headerRow = ['Field', ...SAMPLE_DEVICES.map(device => device.name)];
  data.push(headerRow);

  // General Info Section
  data.push(['GENERAL INFO', ...new Array(SAMPLE_DEVICES.length).fill('')]);

  // Get all unique general info fields
  const allGeneralFields = new Set<string>();
  SAMPLE_DEVICES.forEach(device => {
    Object.keys(device.fields).forEach(field => allGeneralFields.add(field));
  });

  // Add general info rows
  Array.from(allGeneralFields).forEach(field => {
    const row = [field, ...SAMPLE_DEVICES.map(device => device.fields[field] || '')];
    data.push(row);
  });

  // Add specification sections
  SPECIFICATION_CATEGORIES.forEach(category => {
    // Empty separator row
    data.push(['', ...new Array(SAMPLE_DEVICES.length).fill('')]);

    // Category header
    data.push([category.name, ...new Array(SAMPLE_DEVICES.length).fill('')]);

    // Category fields (with 2 spaces prefix to indicate specifications)
    category.fields.forEach(field => {
      const row = [`  ${field.key}`, ...field.values];
      data.push(row);
    });
  });

  return data;
}

/**
 * Create and download Excel sample file
 */
export async function downloadExcelSample(filename = 'device_import_sample_standard.xlsx'): Promise<void> {
  try {
    const sampleData = generateSampleData();
    const XLSX = await loadXlsx();

    // Create workbook and worksheet
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet(sampleData);

    // Set column widths for better readability
    const columnWidths = [
      { wch: 25 }, // Field column
      { wch: 30 }, // Device 1
      { wch: 30 }, // Device 2  
      { wch: 30 }, // Device 3
    ];
    worksheet['!cols'] = columnWidths;

    // Style the header row and category headers
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');

    for (let R = range.s.r; R <= range.e.r; ++R) {
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        const cell = worksheet[cellAddress];

        if (cell && cell.v) {
          // Style header row (first row)
          if (R === 0) {
            cell.s = {
              font: { bold: true, color: { rgb: "FFFFFF" } },
              fill: { fgColor: { rgb: "366092" } },
              alignment: { horizontal: "center" }
            };
          }
          // Style category headers (cells in column A that are all caps or contain no spaces at start)
          else if (C === 0 && typeof cell.v === 'string') {
            const cellValue = cell.v as string;
            // Category headers: all caps or no leading spaces
            if (cellValue === cellValue.toUpperCase() || !cellValue.startsWith('  ')) {
              if (cellValue !== '' && !cellValue.startsWith('  ')) {
                cell.s = {
                  font: { bold: true, color: { rgb: "000000" } },
                  fill: { fgColor: { rgb: "E8F4FD" } },
                  alignment: { horizontal: "left" }
                };
              }
            }
          }
        }
      }
    }

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Device Sample');

    // Write and download the file
    XLSX.writeFile(workbook, filename);

    message.success('Đã tải xuống file Excel (.xlsx) mẫu theo chuẩn JSON');
  } catch (error) {
    console.error('Error generating Excel sample:', error);
    message.error('Lỗi khi tạo file Excel mẫu');
  }
}

/**
 * Get sample device data for preview
 */
export function getSampleDeviceData(): SampleDevice[] {
  return SAMPLE_DEVICES;
}

/**
 * Get specification categories for reference
 */
export function getSpecificationCategories(): CategoryData[] {
  return SPECIFICATION_CATEGORIES;
}

/**
 * Add custom device sample (for extensibility)
 */
export function addCustomDeviceSample(device: SampleDevice): void {
  SAMPLE_DEVICES.push(device);
}

/**
 * Add custom specification category (for extensibility)
 */
export function addCustomSpecificationCategory(category: CategoryData): void {
  SPECIFICATION_CATEGORIES.push(category);
}
