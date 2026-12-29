export type CarKind = 'sedan' | 'classic' | 'hatch' | 'van' | 'taxi' | 'police' | 'suv' | 'bus'

/** Модельные размеры в метрах. Оси колёс и стёкла заданы вдоль Z от центра кузова. */
export interface Shape {
  body: number
  length: number
  mirror: number
  roof: number
  wheel: number
  axles: [number, number]
  // Высоты передней кромки, подоконника и задней кромки.
  deck: [number, number, number]
  // Низ лобового, начало и конец крыши, низ заднего стекла.
  cabin: [number, number, number, number]
  roofWidth: number
  // Координаты центров фонарей с правого борта. Слева X меняет знак.
  front: [number, number]
  rear: [number, number]
}

export const shapes: Record<CarKind, Shape> = {
  sedan: {
    body: 1.80, length: 4.72, mirror: 0.125, roof: 1.41, wheel: 0.318,
    axles: [-1.46, 1.32], deck: [0.785, 0.912, 0.94],
    cabin: [-1.02, -0.29, 1.02, 1.65], roofWidth: 1.31,
    front: [0.554, 0.671], rear: [0.609, 0.762],
  },
  classic: {
    body: 1.61, length: 4.17, mirror: 0.113, roof: 1.44, wheel: 0.295,
    axles: [-1.30, 1.125], deck: [0.83, 0.892, 0.87],
    cabin: [-0.88, -0.455, 0.985, 1.39], roofWidth: 1.314,
    front: [0.526, 0.668], rear: [0.555, 0.65],
  },
  hatch: {
    body: 1.65, length: 4.01, mirror: 0.125, roof: 1.395, wheel: 0.289,
    axles: [-1.228, 1.232], deck: [0.744, 0.893, 0.935],
    cabin: [-0.96, -0.335, 1.285, 1.904], roofWidth: 1.255,
    front: [0.554, 0.625], rear: [0.562, 0.744],
  },
  taxi: {
    body: 1.82, length: 4.89, mirror: 0.139, roof: 1.46, wheel: 0.324,
    axles: [-1.50, 1.31], deck: [0.831, 0.911, 0.964],
    cabin: [-1.02, -0.384, 1.02, 1.628], roofWidth: 1.344,
    front: [0.59, 0.67], rear: [0.633, 0.77],
  },
  police: {
    body: 1.69, length: 4.31, mirror: 0.128, roof: 1.43, wheel: 0.298,
    axles: [-1.333, 1.17], deck: [0.802, 0.925, 0.977],
    cabin: [-0.989, -0.385, 0.975, 1.639], roofWidth: 1.264,
    front: [0.567, 0.652], rear: [0.553, 0.77],
  },
  suv: {
    body: 1.87, length: 4.67, mirror: 0.157, roof: 1.806, wheel: 0.38,
    axles: [-1.51, 1.16], deck: [1.029, 1.104, 1.128],
    cabin: [-1.01, -0.48, 1.788, 2.01], roofWidth: 1.504,
    front: [0.626, 0.844], rear: [0.755, 0.831],
  },
  van: {
    body: 2.035, length: 5.51, mirror: 0.216, roof: 2.49, wheel: 0.354,
    axles: [-1.779, 1.121], deck: [1.14, 1.289, 1.289],
    cabin: [-2.008, -1.398, 2.548, 2.678], roofWidth: 1.771,
    front: [0.686, 0.907], rear: [0.872, 0.718],
  },
  bus: {
    body: 2.5, length: 11.4, mirror: 0.231, roof: 2.978, wheel: 0.506,
    axles: [-3.074, 2.766], deck: [1.224, 1.224, 1.224],
    cabin: [-5.633, -5.505, 5.527, 5.633], roofWidth: 2.314,
    front: [0.91, 0.801], rear: [1.067, 0.881],
  },
}

// Эти данные нужны и серверу комнат, где нет рендера Three.js.
export const paints=[0x8e2224,0x1d2c3d,0xcacbc8,0xe9e5d7,0x4f7687,0x184441,0x4b4d53,0xbaa98c,0x852735,0x273440,0x577184,0x151820]
/** Габарит по зеркалам и бамперам в метрах. У внедорожника учтена запаска. */
export const CAR_SIZE = {} as Record<CarKind, { width: number; length: number }>
for(const kind of Object.keys(shapes) as CarKind[]){
  const {body,mirror,length}=shapes[kind]
  CAR_SIZE[kind]={width:body+2*mirror,length}
}
