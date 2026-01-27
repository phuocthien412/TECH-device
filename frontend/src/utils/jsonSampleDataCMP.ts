// src/modules/cmp/utils/jsonSampleDataCMP.ts
// JSON Sample Data for Smart Import based on Device JSON Standard

export const minSample = [
    {
        "general_info": {
            "Product": "Aruba 2930F 48G PoE+ 4SFP Switch",
            "Part Number": "JL262A",
            "Switch Type": "Fixed Port",
            "Routing / Switching": "L3 Lite",
            "Brand": "Aruba"
        },
        "specifications": [
            {
                "category": "Port Types",
                "attributes": [
                    { "key": "LAN Ports", "value": "48x 10/100/1000" },
                    { "key": "SFP Ports", "value": "4x SFP" }
                ]
            }
        ]
    }
];

export const fullSample = [
    {
        "general_info": {
            "Product": "Aruba 2930F 48G PoE+ 4SFP Switch",
            "Part Number": "JL262A",
            "Switch Type": "Fixed Port",
            "Routing / Switching": "Layer 3 Lite",
            "Description": "Aruba 2930F Series Switches",
            "Product Type": "Switch",
            "Brand": "Aruba",
            "Price": "$1,500.00"
        },
        "specifications": [
            {
                "category": "Management",
                "attributes": [
                    { "key": "Management", "value": "Aruba AirWave, Central, CLI, SNMP" },
                    { "key": "Included Accessories", "value": "Mounting Kit" }
                ]
            },
            {
                "category": "Physical Properties",
                "attributes": [
                    { "key": "Dimensions", "value": "4.39 x 44.25 x 30.42 cm" },
                    { "key": "Weight", "value": "4.46 kg" }
                ]
            },
            {
                "category": "Port Types",
                "attributes": [
                    { "key": "LAN Ports", "value": "48x 10/100/1000 PoE+" },
                    { "key": "SFP+ Ports", "value": "4x SFP+" },
                    { "key": "Console Port", "value": "1x RJ45 Console" }
                ]
            },
            {
                "category": "Power Supplies",
                "attributes": [
                    { "key": "Power supply slots", "value": "1x Fixed PSU" },
                    { "key": "Power supply requirements", "value": "AC 100-240V" }
                ]
            },
            {
                "category": "Memory and Processor",
                "attributes": [
                    { "key": "Memory and Processor", "value": "Dual Core ARM Coretex A9 @ 1016 MHz" }
                ]
            },
            {
                "category": "Performance",
                "attributes": [
                    { "key": "Throughput", "value": "77.4 Mpps" },
                    { "key": "Switching Capacity", "value": "104 Gbps" },
                    { "key": "MAC Address Table Size", "value": "32768 entries" }
                ]
            },
            {
                "category": "Electrical Characteristics",
                "attributes": [
                    { "key": "Maximum Power Consumption", "value": "459 W" },
                    { "key": "PoE power", "value": "370 W" }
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
