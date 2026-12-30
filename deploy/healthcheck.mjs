const port=process.env.VLING_PORT||'4317';
const response=await fetch('http://127.0.0.1:'+port+'/api/health');
if(!response.ok)throw new Error('Health check failed: '+response.status);
const value=await response.json();
if(value.status!=='ok')throw new Error('Service unhealthy');
console.log('Health check passed: '+value.status);
