const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { sequelize } = require('../config/database');

/**
 * Script to manually add offerLetterUrl and offerDescription columns to job_applications table
 * Run this if Sequelize sync doesn't add the columns automatically
 */
const addOfferLetterColumns = async () => {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Database connection established.');

    // Check if columns exist
    const [results] = await sequelize.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'job_applications' 
      AND column_name IN ('offerLetterUrl', 'offerDescription')
    `);

    const existingColumns = results.map(r => r.column_name);
    console.log('Existing columns:', existingColumns);

    // Add offerLetterUrl if it doesn't exist (case-insensitive check)
    const hasOfferLetterUrl = existingColumns.some(col => col.toLowerCase() === 'offerletterurl');
    if (!hasOfferLetterUrl) {
      console.log('Adding offerLetterUrl column...');
      await sequelize.query(`
        ALTER TABLE job_applications 
        ADD COLUMN "offerLetterUrl" VARCHAR(255) NULL
      `);
      console.log('✓ offerLetterUrl column added');
    } else {
      console.log('✓ offerLetterUrl column already exists');
    }

    // Add offerDescription if it doesn't exist (case-insensitive check)
    const hasOfferDescription = existingColumns.some(col => col.toLowerCase() === 'offerdescription');
    if (!hasOfferDescription) {
      console.log('Adding offerDescription column...');
      await sequelize.query(`
        ALTER TABLE job_applications 
        ADD COLUMN "offerDescription" TEXT NULL
      `);
      console.log('✓ offerDescription column added');
    } else {
      console.log('✓ offerDescription column already exists');
    }

    console.log('\n✅ Database columns check completed!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error adding columns:', error);
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      original: error.original
    });
    process.exit(1);
  }
};

addOfferLetterColumns();

