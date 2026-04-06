
import { notificationService } from '../services/notificationService';
import { saveAs } from 'file-saver';

// Dynamic import for ExcelJS
const loadExcelJS = async () => {
  const ExcelJS = await import('exceljs');
  return ExcelJS.default || ExcelJS;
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

const SAMPLE_DEVICES: SampleDevice[] = [
  {
    name: 'Aruba Switch Sample',
    fields: {
      'Product': 'Aruba 2930F 48G PoE+ 4SFP Switch',
      'Category': 'Switch',
      'Type': 'Access Switch',
      'Brand': 'Aruba',
      'Price': '$1,800.00',
      'Description': 'Layer 3 Access Switch with 48x 1GbE PoE+ ports and 4x SFP uplinks.',
      'Site': 'https://www.arubanetworks.com/products/switches/access/2930f/'
    }
  },
  {
    name: 'Aruba AP Sample',
    fields: {
      'Product': 'Aruba AP-535 (US) Campus Access Point',
      'Category': 'AP',
      'Type': 'Indoor',
      'Brand': 'Aruba',
      'Price': '$950.00',
      'Description': 'High-performance Wi-Fi 6 (802.11ax) AP for ultra-high density environments.',
      'Site': 'https://www.arubanetworks.com/products/wireless/access-points/indoor-access-points/530-series/'
    }
  },
  {
    name: 'Aruba CX Switch Sample',
    fields: {
      'Product': 'Aruba CX 6300M 24-port SFP+ Switch',
      'Category': 'Switch',
      'Type': 'Core Switch',
      'Brand': 'Aruba',
      'Price': '$4,200.00',
      'Description': 'Next-gen stackable Layer 3 switch with 24x 1/10/25/50GbE SFP+ ports.',
      'Site': 'https://www.arubanetworks.com/products/switches/core-and-aggregation/6300/'
    }
  }
];

/**
 * Specification categories with sample data - Strict V3 Standard
 */
const SPECIFICATION_CATEGORIES: CategoryData[] = [
  {
    name: 'Ports',
    fields: [
      {
        key: 'Ports',
        values: [
          '48x 10/100/1000 PoE+ ports, 4x 1GbE SFP',     // Device 1
          '1x HPE SmartRate port (5Gbps), 1x 1GbE',      // Device 2
          '24x 1/10/25/50GbE SFP+ ports, 4x 50GbE Uplink' // Device 3
        ]
      }
    ]
  },
  {
    name: 'Wireless',
    fields: [
      {
        key: 'Number of Radios',
        values: [
          'N/A',
          '2',
          'N/A'
        ]
      },
      {
        key: 'MIMO + Spatial Streams',
        values: [
          'N/A',
          '5GHz 802.11ax 4x4:4 MIMO\n2.4GHz 802.11ax 4x4:4 MIMO',
          'N/A'
        ]
      },
      {
        key: 'Spatial Streams',
        values: [
          'N/A',
          '4',
          'N/A'
        ]
      },
      {
        key: 'Wi-fi Alliance Certification',
        values: [
          'N/A',
          'Wi-Fi 6 Certified (Release 2), WPA3',
          'N/A'
        ]
      },
      {
        key: 'Wifi 6',
        values: ['No', 'Yes', 'No']
      },
      {
        key: 'Wifi 6E',
        values: ['No', 'No', 'No']
      },
      {
        key: 'Wifi 7',
        values: ['No', 'No', 'No']
      },
      {
        key: 'MIMO',
        values: ['N/A', '4x4:4', 'N/A']
      }
    ]
  },
  {
    name: 'Hardware',
    fields: [
      {
        key: 'Memory and Processor',
        values: [
          'Dual Core ARM Coretex A9 @ 1016 MHz, 1 GB DDR3 SDRAM',
          'Quad-core processor, 2GB RAM',
          'Quad Core ARM Cortex™ A72 @ 1.8GHz, 8 GB DDR4'
        ]
      },
      {
        key: 'MAC Address Table Size',
        values: [
          '32,768 entries',
          'N/A',
          '32,768 entries'
        ]
      }
    ]
  },
  {
    name: 'Power',
    fields: [
      {
        key: 'Maximum Power Rating',
        values: [
          '459 W',
          '30W (DC), 26.4W (PoE)',
          '200 W (System only)'
        ]
      },
      {
        key: 'Power Inputs',
        values: [
          '100-127 / 200-240 VAC',
          'PoE (802.3at/bt) or 48V DC',
          '100-240 VAC'
        ]
      },
      {
        key: 'DC',
        values: ['No', 'Yes (48V)', 'No']
      },
      {
        key: '802.3af',
        values: ['Yes', 'Yes', 'Yes']
      },
      {
        key: '802.3at',
        values: ['Yes', 'Yes', 'Yes']
      },
      {
        key: '802.3bt, Type 3',
        values: ['No', 'Yes', 'No']
      },
      {
        key: '802.3bt, Type 4',
        values: ['No', 'No', 'No']
      }
    ]
  },
  {
    name: 'Antenna',
    fields: [
      {
        key: 'Antenna Connector',
        values: [
          'N/A',
          'N/A',
          'N/A'
        ]
      },
      {
        key: 'Antenna',
        values: [
          'N/A',
          'Internal downtilt omni-directional antennas',
          'N/A'
        ]
      },
      {
        key: 'Number of Internal Antennas',
        values: [
          '0',
          '4',
          '0'
        ]
      },
      {
        key: 'Number of External Antennas',
        values: [
          '0',
          '0',
          '0'
        ]
      },
      {
        key: 'Internal Antenna',
        values: ['No', 'Yes (Integrated)', 'No']
      },
      {
        key: 'External Antenna',
        values: ['No', 'No', 'No']
      }
    ]
  },
  {
    name: 'Physical Properties',
    fields: [
      {
        key: 'Dimensions',
        values: [
          '4.39 x 44.25 x 30.42 cm',
          '240mm x 240mm x 57mm',
          '4.4 x 44.2 x 38.5 cm'
        ]
      },
      {
        key: 'Weight',
        values: [
          '4.46 kg',
          '1.27 kg',
          '5.8 kg'
        ]
      }
    ]
  }
];

/**
 * Create and download Excel sample file using ExcelJS
 */
export async function downloadExcelSample(filename = 'device_import_sample_standard.xlsx'): Promise<void> {
  try {
    const ExcelJS = await loadExcelJS();
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Device Sample');

    // Define columns
    worksheet.columns = [
      { header: 'Field', key: 'field', width: 30 },
      { header: SAMPLE_DEVICES[0].name, key: 'device1', width: 35 },
      { header: SAMPLE_DEVICES[1].name, key: 'device2', width: 35 },
      { header: SAMPLE_DEVICES[2].name, key: 'device3', width: 35 },
    ];

    // Style Header Row
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '366092' }
    };
    headerRow.alignment = { horizontal: 'center' };

    // General Info Section
    worksheet.addRow(['GENERAL INFO']);
    const genInfoRow = worksheet.lastRow;
    if (genInfoRow) {
      genInfoRow.font = { bold: true };
      genInfoRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'E8F4FD' } };
    }

    // Add General Info Fields
    const allGeneralFields = new Set<string>();
    SAMPLE_DEVICES.forEach(device => {
      Object.keys(device.fields).forEach(field => allGeneralFields.add(field));
    });

    Array.from(allGeneralFields).forEach(field => {
      const rowData = [field, ...SAMPLE_DEVICES.map(device => device.fields[field] || '')];
      worksheet.addRow(rowData);
    });

    // Add specification sections
    SPECIFICATION_CATEGORIES.forEach(category => {
      // Empty separator row
      worksheet.addRow([]);

      // Category header
      worksheet.addRow([category.name]);
      const catHeader = worksheet.lastRow;
      if (catHeader) {
        catHeader.font = { bold: true };
        catHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'E8F4FD' } };
      }

      // Fields
      category.fields.forEach(field => {
        const rowData = [`  ${field.key}`, ...field.values];
        worksheet.addRow(rowData);
      });
    });

    // Write Buffer and Save
    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(new Blob([buffer]), filename);

    notificationService.toast('success', 'Đã tải xuống file Excel (.xlsx) mẫu theo chuẩn JSON');
  } catch (error) {
    console.error('Error generating Excel sample:', error);
    notificationService.toast('error', 'Lỗi khi tạo file Excel mẫu');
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
