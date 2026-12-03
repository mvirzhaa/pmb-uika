// Sub-folder tempat aplikasi dipasang, mis. BASE_PATH=/data
const b = (process.env.BASE_PATH || '').replace(/^\/+|\/+$/g, '');
module.exports = b ? '/' + b : '';
