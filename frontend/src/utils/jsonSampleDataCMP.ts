// src/modules/cmp/utils/jsonSampleDataCMP.ts
// JSON Sample Data for Smart Import based on Device JSON Standard

export const minSample = [
    {
        "general_info": {
            "Product": "Aruba Instant On AP11",
            "Price": "$80.00",
            "Brand": "Aruba"
        },
        "specifications": [
            {
                "category": "Ports",
                "attributes": [
                    { "key": "Ports", "value": "1x Gigabit Ethernet" }
                ]
            },
            {
                "category": "Wireless",
                "attributes": [
                    { "key": "Wi-fi Alliance Certification", "value": "Wi-Fi 5 (802.11ac)" }
                ]
            }
        ]
    }
];

export const fullSample = [
    {
        "general_info": {
            "Product": "Aruba 2930F 48G PoE+ 4SFP Switch",
            "Price": "$1,500.00",
            "Description": "Aruba 2930F Series Switches",
            "Brand": "Aruba",
            "Site": "indoor",
            "Part Number": "JL262A",
            "Product Type": "Switch"
        },
        "specifications": [
            {
                "category": "Ports",
                "attributes": [
                    { "key": "Ports", "value": "48x 10/100/1000 PoE+, 4x SFP+" },
                    { "key": "Antenna Connector", "value": "N/A" }
                ]
            },
            {
                "category": "Wireless",
                "attributes": [
                    { "key": "Wi-fi Alliance Certification", "value": "N/A" },
                    { "key": "Spatial Streams", "value": "N/A" }
                ]
            },
            {
                "category": "Hardware",
                "attributes": [
                    { "key": "Memory and Processor", "value": "Dual Core ARM Coretex A9 @ 1016 MHz" },
                    { "key": "MAC Address Table Size", "value": "32768 entries" }
                ]
            },
            {
                "category": "Power",
                "attributes": [
                    { "key": "Maximum Power Rating", "value": "459 W" },
                    { "key": "Power Inputs", "value": "AC 100-240V" }
                ]
            },
            {
                "category": "Antenna",
                "attributes": [
                    { "key": "Antenna", "value": "N/A" },
                    { "key": "Number of Internal Antennas", "value": "0" },
                    { "key": "Number of External Antennas", "value": "0" }
                ]
            },
            {
                "category": "Physical Properties",
                "attributes": [
                    { "key": "Dimensions", "value": "4.39 x 44.25 x 30.42 cm" },
                    { "key": "Weight", "value": "4.46 kg" }
                ]
            }
        ]
    }
];

/**
 * Get formatted JSON sample as string
 */
export function getJSONSampleString(isArray = false): string {
    const sample = isArray ? fullSample : fullSample[0];
    return JSON.stringify(sample, null, 2);
}

/**
 * Get minimal JSON structure for quick reference
 */
export function getMinimalJSONString(): string {
    return JSON.stringify(minSample, null, 2);
}
