export const defaultServices = [{
  id: 'pass',
  price: 200,
  details: ''
}, {
  id: 'skin',
  price: 100,
  details: ''
}, {
  id: 'special',
  price: 300,
  details: ''
}, {
  id: 'partner',
  price: 0,
  details: ''
}];
export const defaultOptions = [{
  id: 'hair',
  label: 'ผมสมูท',
  price: 50,
  enabled: 1
}, {
  id: 'eyes',
  label: 'ตากะพริบ',
  price: 30,
  enabled: 1
}, {
  id: 'face',
  label: 'เปลี่ยนหน้า',
  price: 70,
  enabled: 1
}];
export function previewState() {
  return {
    preview: true,
    season: {
      id: 1,
      name: 'Season 01',
      status: 'draft'
    },
    user: null,
    application: null,
    hasPass: false,
    catalog: defaultServices,
    options: defaultOptions,
    used: 0,
    methods: []
  };
}
