export interface CameraOption {
    id: string;
    name: string;
    image?: string;
    type?: string;
}

// 摄影机
export const CAMERAS: CameraOption[] = [
    { id: '', name: '不指定' },
    { id: 'Arri Alexa 35', name: 'Arri Alexa 35', image: '/camera/Camera/Arri Alexa 35.webp', type: 'DIGITAL' },
    { id: 'Arriflex 16SR', name: 'Arriflex 16SR', image: '/camera/Camera/Arriflex 16SR.webp', type: 'FILM' },
    { id: 'IMAX Film Camera', name: 'IMAX Film Camera', image: '/camera/Camera/IMAX Film Camera.webp', type: 'FILM' },
    { id: 'Panavision Millennium DXL2', name: 'Panavision DXL2', image: '/camera/Camera/Panavision Millennium DXL2.webp', type: 'DIGITAL' },
    { id: 'Red V Raptor', name: 'Red V Raptor', image: '/camera/Camera/Red V Raptor.webp', type: 'DIGITAL' },
    { id: 'Sony Venice', name: 'Sony Venice', image: '/camera/Camera/Sony Venice.webp', type: 'DIGITAL' },
    // 备用图标，如果需要可以增加
];

// 镜头
export const LENSES: CameraOption[] = [
    { id: '', name: '不指定' },
    { id: 'ARRI Signature Prime', name: 'ARRI Signature Prime', image: '/camera/Lens/ARRI Signture Prime.webp' },
    { id: 'Canon K-35', name: 'Canon K-35', image: '/camera/Lens/Canon K-35.webp' },
    { id: 'Cooke S4', name: 'Cooke S4', image: '/camera/Lens/Cooke S4.webp' },
    { id: 'Hawk V-Lite', name: 'Hawk V-Lite', image: '/camera/Lens/Hawk V-Lite.webp' },
    { id: 'Helios', name: 'Helios 44-2', image: '/camera/Lens/Helios.webp' },
    { id: 'JDC Xtal Xpress', name: 'JDC Xtal Xpress', image: '/camera/Lens/JDC Xtal Xpress.webp' },
    { id: 'Laowa Macro', name: 'Laowa Macro', image: '/camera/Lens/Laowa Macro.webp' },
    { id: 'Lensbaby', name: 'Lensbaby', image: '/camera/Lens/Lensbaby.webp' },
    { id: 'Panavision C-Series', name: 'Panavision C-Series', image: '/camera/Lens/Panavision C-Series.webp' },
    { id: 'Petzval', name: 'Petzval', image: '/camera/Lens/Petzval.webp' },
    { id: 'Zeiss Ultra Prime', name: 'Zeiss Ultra Prime', image: '/camera/Lens/Zeiss Ultra Prime.webp' },
];

// 焦距
export const FOCAL_LENGTHS: CameraOption[] = [
    { id: '', name: '不指定' },
    { id: '8mm', name: '8mm (鱼眼)' },
    { id: '14mm', name: '14mm (超广角)' },
    { id: '24mm', name: '24mm (广角)' },
    { id: '35mm', name: '35mm (人文)' },
    { id: '50mm', name: '50mm (标准)' },
    { id: '75mm', name: '75mm (人像)' },
    { id: '85mm', name: '85mm (人像)' },
    { id: '100mm', name: '100mm (微距)' },
    { id: '125mm', name: '125mm (长焦)' },
    { id: '200mm', name: '200mm (超长焦)' },
];

// 光圈
export const APERTURES: CameraOption[] = [
    { id: '', name: '不指定' },
    { id: 'f/1.2', name: 'f/1.2', image: '/camera/Aperture/f-1.4.webp' }, // 极大光圈
    { id: 'f/1.4', name: 'f/1.4', image: '/camera/Aperture/f-1.4.webp' },
    { id: 'f/1.8', name: 'f/1.8', image: '/camera/Aperture/f-1.4.webp' },
    { id: 'f/2.8', name: 'f/2.8', image: '/camera/Aperture/f-4.webp' },
    { id: 'f/4', name: 'f/4', image: '/camera/Aperture/f-4.webp' },
    { id: 'f/5.6', name: 'f/5.6', image: '/camera/Aperture/f-4.webp' },
    { id: 'f/8', name: 'f/8', image: '/camera/Aperture/f-11.webp' },
    { id: 'f/11', name: 'f/11', image: '/camera/Aperture/f-11.webp' },
    { id: 'f/16', name: 'f/16', image: '/camera/Aperture/f-11.webp' },
    { id: 'f/22', name: 'f/22', image: '/camera/Aperture/f-11.webp' }, // 极小光圈
];
