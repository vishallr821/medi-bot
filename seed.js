
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting seed...');

    // 1. Seed Doctors
    const doctor = await prisma.doctor.upsert({
        where: { email: 'dr.smith@carebot.com' },
        update: {},
        create: {
            name: 'Dr. John Smith',
            specialty: 'General Medicine',
            email: 'dr.smith@carebot.com',
            startTime: '09:00',
            endTime: '17:00',
            available: true,
        },
    });
    console.log(`Created Doctor: ${doctor.name}`);

    const doctor2 = await prisma.doctor.upsert({
        where: { email: 'dr.doe@carebot.com' },
        update: {},
        create: {
            name: 'Dr. Jane Doe',
            specialty: 'Cardiology',
            email: 'dr.doe@carebot.com',
            startTime: '10:00',
            endTime: '16:00',
            available: true,
        },
    });
    console.log(`Created Doctor: ${doctor2.name}`);

    // 2. Seed Wards
    const ward = await prisma.ward.create({
        data: {
            name: 'General Ward A',
            type: 'GENERAL',
            pricePerDay: 500,
            beds: {
                create: [
                    { number: 'A-101' },
                    { number: 'A-102' },
                    { number: 'A-103' },
                ],
            },
        },
    });
    console.log(`Created Ward: ${ward.name}`);

    // 3. Seed Medicines
    const medicines = [
        { name: 'Paracetamol', price: 10, stock: 100, unit: 'Tablet' },
        { name: 'Amoxicillin', price: 50, stock: 50, unit: 'Capsule' },
        { name: 'Ibuprofen', price: 15, stock: 80, unit: 'Tablet' },
    ];

    for (const med of medicines) {
        await prisma.medicine.upsert({
            where: { name: med.name },
            update: med,
            create: med,
        });
    }
    console.log('Created/Updated Medicines');

    console.log('✅ Seed completed.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
