import type { TFunction } from 'i18next';
import type { FilterGroup } from '../../../../components/common/DeviceFilter';

export const createCmpDeviceFilterGroups = (
    t: TFunction,
    mergedBrandOptions: Array<{ label: string; value: string }>,
    mergedCategoryOptions: Array<{ label: string; value: string }>
): FilterGroup[] => {
    return [
        {
            key: 'brand',
            label: t('common.brand'),
            type: 'multiple',
            options: mergedBrandOptions,
        },
        {
            key: 'category',
            label: t('common.category'),
            type: 'multiple',
            options: mergedCategoryOptions,
        },
        {
            key: 'device_type',
            label: 'Type',
            type: 'select',
            options: ['Indoor', 'Outdoor', 'Industrial', 'Ruggedized'].map((type) => ({ label: type, value: type })),
        },
        {
            key: 'wifi_standard',
            label: 'Wifi Standard',
            type: 'multiple',
            options: [
                { label: 'Wifi 6', value: 'Wifi 6' },
                { label: 'Wifi 6E', value: 'Wifi 6E' },
                { label: 'Wifi 7', value: 'Wifi 7' },
            ],
        },
        {
            key: 'mimo',
            label: 'MIMO',
            type: 'dual_input',
            inputType: 'number',
            labels: ['Tx', 'Rx'],
            separator: 'x',
            options: [],
        },
        {
            key: 'antenna_type',
            label: 'Antenna',
            type: 'select',
            options: [
                { label: 'Internal', value: 'Internal' },
                { label: 'External', value: 'External' },
            ],
        },
        {
            key: 'spatial_streams',
            label: 'Spatial Streams',
            type: 'input',
            inputType: 'number',
            placeholder: 'Nhập giá trị (VD: 4)',
            options: [],
        },
        {
            key: 'power_source',
            label: 'Power Source',
            type: 'multiple',
            options: [
                { label: 'DC', value: 'DC' },
                { label: '802.3af (PoE)', value: '802.3af' },
                { label: '802.3at (PoE+)', value: '802.3at' },
                { label: '802.3bt (Type 3)', value: '802.3bt, Type 3' },
                { label: '802.3bt (Type 4)', value: '802.3bt, Type 4' },
            ],
        },
    ];
};
