export interface MovementOption {
    id: string;      // 英文 prompt 值
    label: string;   // 中文显示名
    desc?: string;   // 悬浮提示或副标题
}

export const MOVEMENT_CATEGORIES = {
    movement: '机位运动',
    direction: '运动方向',
    angle: '机位角度',
    speed: '速度/幅度',
    style: '经典风格',
    device: '模拟设备'
};

export const MOVEMENT_OPTIONS: Record<string, MovementOption[]> = {
    movement: [
        { id: 'Static', label: '定', desc: '静止镜头' },
        { id: 'Dolly In', label: '推', desc: '推镜头' },
        { id: 'Dolly Out', label: '拉', desc: '拉镜头' },
        { id: 'Pan', label: '摇', desc: '摇镜头' },
        { id: 'Track', label: '移', desc: '移镜头' },
        { id: 'Follow', label: '跟', desc: '跟随镜头' },
        { id: 'Orbit', label: '绕', desc: '环绕镜头' },
        { id: 'Whip Pan', label: '甩', desc: '甩镜头' },
    ],
    direction: [
        { id: 'moving forward', label: '向前' },
        { id: 'moving backward', label: '向后' },
        { id: 'moving left', label: '向左' },
        { id: 'moving right', label: '向右' },
        { id: 'moving up', label: '向上' },
        { id: 'moving down', label: '向下' },
    ],
    angle: [
        { id: 'Eye-level angle', label: '平视', desc: '等高视角' },
        { id: 'Low Angle', label: '低昂', desc: '仰拍' },
        { id: 'High Angle', label: '高俯', desc: '俯拍' },
        { id: 'Top-down angle', label: '上帝视角', desc: '垂直俯视' },
        { id: 'Bird\'s Eye View', label: '鸟瞰', desc: '远距离高空俯视' },
        { id: 'Point of View', label: 'POV', desc: '主观视角' },
        { id: 'Dutch Angle', label: '荷兰角', desc: '倾斜镜头' },
    ],
    speed: [
        { id: 'Fast speed', label: '快速' },
        { id: 'Slow speed', label: '慢速' },
        { id: '30 degree rotation', label: '30°' },
        { id: '90 degree rotation', label: '90°' },
        { id: '180 degree rotation', label: '180°' },
        { id: '360 degree rotation', label: '360°' },
    ],
    style: [
        { id: 'One-point perspective', label: '单点透视', desc: '类似韦斯·安德森的对称构图' },
        { id: 'Dolly Zoom', label: '希区柯克变焦', desc: '眩晕效果' },
        { id: 'Snap Zoom', label: '昆汀快速变焦', desc: '突然的推拉缩放' },
        { id: 'Inception Roll', label: '盗梦空间旋转', desc: '镜头水平 360° 旋转' },
        { id: 'Bullet Time', label: '子弹时间', desc: '极慢速或静止的时空凝结' },
        { id: 'Slow Motion', label: '升格慢动作', desc: '高帧率慢放效果' },
    ],
    device: [
        { id: 'FPV drone', label: 'FPV穿越机', desc: '极速、灵活的飞行视角' },
        { id: 'Drone shot', label: '航拍', desc: '平稳的高空无人机运动' },
        { id: 'Handheld camera', label: '手持运镜', desc: '带有自然的呼吸感和轻微抖动' },
        { id: 'Crane shot', label: '摇臂', desc: '大范围弧形升降运动' },
        { id: 'Motion control camera', label: '机械臂', desc: '精准、工业化的运动控制' },
        { id: 'Action camera', label: '运动相机', desc: '类似 GoPro 的广角且剧烈运动的观感' },
    ]
};
