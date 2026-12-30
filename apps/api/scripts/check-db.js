import 'dotenv/config';
import mysql from 'mysql2/promise';
const connection=await mysql.createConnection({host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER||'root',password:process.env.DB_PASSWORD||''});
const [rows]=await connection.query('SHOW DATABASES');
console.log(rows.map(x=>x.Database).includes(process.env.DB_NAME||'shopsense_ai')?'ShopSense database exists.':'ShopSense database is not created yet. Start the API to initialise it.');
await connection.end();
