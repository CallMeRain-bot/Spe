const { createClient } = require('@supabase/supabase-js');
const { decrypt } = require('../services/crypto.cjs');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

async function exportHistory() {
    console.log('--- Starting History Export ---');
    console.log('Fetching data from "delivered" table...');

    const { data: records, error } = await supabase
        .from('delivered')
        .select('*')
        .order('delivered_at', { ascending: false });

    if (error) {
        console.error('Error fetching records:', error.message);
        process.exit(1);
    }

    console.log(`Found ${records.length} records. Decrypting...`);

    const exportedData = records.map(record => {
        try {
            const decrypted = decrypt(record.data_encrypted);
            return {
                order_id: record.order_id,
                delivered_at: record.delivered_at,
                data: decrypted
            };
        } catch (e) {
            console.error(`Failed to decrypt order ${record.order_id}:`, e.message);
            return {
                order_id: record.order_id,
                delivered_at: record.delivered_at,
                error: 'Decryption failed'
            };
        }
    });

    const outputPath = path.join(__dirname, '../../history_export.txt');
    fs.writeFileSync(outputPath, JSON.stringify(exportedData, null, 2), 'utf8');

    console.log(`--- Export Complete ---`);
    console.log(`Data saved to: ${outputPath}`);
    console.log(`Total records exported: ${exportedData.length}`);
}

exportHistory().catch(err => {
    console.error('Fatal error during export:', err);
    process.exit(1);
});
