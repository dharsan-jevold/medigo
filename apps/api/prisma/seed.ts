import { PrismaClient, Role, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { config } from 'dotenv';

config({ path: '../../.env' });
process.env.DATABASE_URL ??= 'postgresql://medigo:medigo_dev_only@localhost:5432/medigo?schema=public';

const db = new PrismaClient();
async function main() {
  const passwordHash = await bcrypt.hash('ChangeMe123!', 12);
  const apollo = await db.pharmacy.upsert({where:{id:'seed-apollo'},update:{},create:{id:'seed-apollo',name:'Apollo Pharmacy',area:'Adyar'}});
  await db.pharmacy.upsert({where:{id:'seed-wellness'},update:{},create:{id:'seed-wellness',name:'Wellness Forever',area:'Besant Nagar'}});
  const medicines = [
    { name: 'Paracetamol', strength: '500 mg', dosageForm: 'Tablet', category: 'Fever & Pain Relief', genericName: 'Acetaminophen', packSize: 'Strip of 10', requiresPrescription: false, price: new Prisma.Decimal('20.00') },
    { name: 'Ibuprofen', strength: '200 mg', dosageForm: 'Tablet', category: 'Fever & Pain Relief', genericName: 'Ibuprofen', packSize: 'Strip of 10', requiresPrescription: false, price: new Prisma.Decimal('32.50') },
    { name: 'Cetirizine', strength: '10 mg', dosageForm: 'Tablet', category: 'Cold & Cough', genericName: 'Cetirizine HCl', packSize: 'Strip of 10', requiresPrescription: false, price: new Prisma.Decimal('28.00') },
    { name: 'Saline nasal spray', strength: '0.65%', dosageForm: 'Nasal spray', category: 'Cold & Cough', genericName: 'Sodium Chloride', packSize: 'Bottle of 30 ml', requiresPrescription: false, price: new Prisma.Decimal('75.00') },
    { name: 'Omeprazole', strength: '20 mg', dosageForm: 'Capsule', category: 'Digestive Care', genericName: 'Omeprazole', packSize: 'Strip of 15', requiresPrescription: false, price: new Prisma.Decimal('65.00') },
    { name: 'ORS', strength: '21 g', dosageForm: 'Powder sachet', category: 'Digestive Care', genericName: 'Oral Rehydration Salts', packSize: 'Box of 5 Sachets', requiresPrescription: false, price: new Prisma.Decimal('45.00') },
    { name: 'Antiseptic Solution', strength: '100 ml', dosageForm: 'Liquid', category: 'First Aid', genericName: 'Chlorhexidine & Cetrimide', packSize: 'Bottle of 100 ml', requiresPrescription: false, price: new Prisma.Decimal('60.00') },
    { name: 'Adhesive Bandages', strength: 'Standard', dosageForm: 'Strips', category: 'First Aid', genericName: 'Elastic Adhesive', packSize: 'Pack of 20', requiresPrescription: false, price: new Prisma.Decimal('50.00') },
    { name: 'Vitamin C', strength: '500 mg', dosageForm: 'Tablet', category: 'Vitamins & Supplements', genericName: 'Ascorbic Acid', packSize: 'Bottle of 60', requiresPrescription: false, price: new Prisma.Decimal('120.00') },
    { name: 'Vitamin D3', strength: '60000 IU', dosageForm: 'Capsule', category: 'Vitamins & Supplements', genericName: 'Cholecalciferol', packSize: 'Pack of 4', requiresPrescription: false, price: new Prisma.Decimal('95.00') },
    { name: 'Hand Sanitizer', strength: '70% Alcohol', dosageForm: 'Gel', category: 'Personal Care', genericName: 'Ethyl Alcohol', packSize: 'Bottle of 200 ml', requiresPrescription: false, price: new Prisma.Decimal('85.00') },
    { name: 'Amoxicillin', strength: '500 mg', dosageForm: 'Capsule', category: 'Other Medicines', genericName: 'Amoxicillin Trihydrate', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('85.00') },
    { name: 'Azithromycin', strength: '500 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Azithromycin', packSize: 'Strip of 3', requiresPrescription: true, price: new Prisma.Decimal('110.00') },
    { name: 'Metformin', strength: '500 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Metformin Hydrochloride', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('35.00') },
    { name: 'Amlodipine', strength: '5 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Amlodipine Besylate', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('28.00') },
    { name: 'Atorvastatin', strength: '10 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Atorvastatin Calcium', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('42.00') },
    { name: 'Losartan', strength: '50 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Losartan Potassium', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('58.00') },
    { name: 'Pantoprazole', strength: '40 mg', dosageForm: 'Tablet', category: 'Digestive Care', genericName: 'Pantoprazole Sodium', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('49.00') },
    { name: 'Levothyroxine', strength: '50 mcg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Thyroxine Sodium', packSize: 'Strip of 100', requiresPrescription: true, price: new Prisma.Decimal('115.00') },
    { name: 'Montelukast', strength: '10 mg', dosageForm: 'Tablet', category: 'Cold & Cough', genericName: 'Montelukast Sodium', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('92.00') },
    { name: 'Fexofenadine', strength: '120 mg', dosageForm: 'Tablet', category: 'Cold & Cough', genericName: 'Fexofenadine Hydrochloride', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('78.00') },
    { name: 'Cefixime', strength: '200 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Cefixime', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('145.00') },
    { name: 'Doxycycline', strength: '100 mg', dosageForm: 'Capsule', category: 'Other Medicines', genericName: 'Doxycycline Hyclate', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('68.00') },
    { name: 'Glimepiride', strength: '1 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Glimepiride', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('34.00') },
    { name: 'Telmisartan', strength: '40 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Telmisartan', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('72.00') },
    { name: 'Ondansetron', strength: '4 mg', dosageForm: 'Tablet', category: 'Digestive Care', genericName: 'Ondansetron', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('36.00') },
    { name: 'Diclofenac', strength: '50 mg', dosageForm: 'Tablet', category: 'Fever & Pain Relief', genericName: 'Diclofenac Sodium', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('31.00') },
    { name: 'Clopidogrel', strength: '75 mg', dosageForm: 'Tablet', category: 'Other Medicines', genericName: 'Clopidogrel Bisulfate', packSize: 'Strip of 10', requiresPrescription: true, price: new Prisma.Decimal('64.00') },
    { name: 'Salbutamol', strength: '100 mcg', dosageForm: 'Inhaler', category: 'Cold & Cough', genericName: 'Salbutamol Sulfate', packSize: '200 metered doses', requiresPrescription: true, price: new Prisma.Decimal('165.00') },
    { name: 'Budesonide', strength: '200 mcg', dosageForm: 'Inhaler', category: 'Cold & Cough', genericName: 'Budesonide', packSize: '200 metered doses', requiresPrescription: true, price: new Prisma.Decimal('245.00') },
    { name: 'Loratadine', strength: '10 mg', dosageForm: 'Tablet', category: 'Cold & Cough', genericName: 'Loratadine', packSize: 'Strip of 10', requiresPrescription: false, price: new Prisma.Decimal('32.00') },
    { name: 'Calcium + Vitamin D3', strength: '500 mg + 250 IU', dosageForm: 'Tablet', category: 'Vitamins & Supplements', genericName: 'Calcium Carbonate + Cholecalciferol', packSize: 'Strip of 15', requiresPrescription: false, price: new Prisma.Decimal('89.00') },
    { name: 'Cough Syrup', strength: '100 ml', dosageForm: 'Syrup', category: 'Cold & Cough', genericName: 'Dextromethorphan combination', packSize: 'Bottle of 100 ml', requiresPrescription: false, price: new Prisma.Decimal('92.00') },
    { name: 'Digital Thermometer', strength: 'Standard', dosageForm: 'Device', category: 'Other Medicines', genericName: 'Digital thermometer', packSize: '1 unit', requiresPrescription: false, price: new Prisma.Decimal('145.00') },
    { name: 'Glucometer Test Strips', strength: 'Standard', dosageForm: 'Test strips', category: 'Other Medicines', genericName: 'Blood glucose test strips', packSize: 'Pack of 25', requiresPrescription: false, price: new Prisma.Decimal('275.00') }
  ];
  for (const medicine of medicines) {
    const { name, strength, dosageForm, ...details } = medicine;
    await db.medicine.upsert({
      where: { name_strength_dosageForm: { name, strength, dosageForm } },
      update: { active: true, ...details },
      create: medicine
    });
  }
  const rider = await db.deliveryPartner.upsert({where:{phone:'+919840144320'},update:{},create:{id:'seed-rider',name:'Sanjay Kumar',phone:'+919840144320'}});
  const rider2 = await db.deliveryPartner.upsert({where:{phone:'+919840155431'},update:{},create:{id:'seed-rider-2',name:'Ramesh Patel',phone:'+919840155431',active:true}});
  const rider3 = await db.deliveryPartner.upsert({where:{phone:'+919840166542'},update:{},create:{id:'seed-rider-3',name:'Vikram Sethi',phone:'+919840166542',active:true}});
  const rider4 = await db.deliveryPartner.upsert({where:{phone:'+919840177653'},update:{},create:{id:'seed-rider-4',name:'Karthik Raja',phone:'+919840177653',active:false}});

  if (!await db.user.findFirst({ where: { role: Role.ADMIN }, select: { id: true } })) {
    const initialPassword = process.env.ADMIN_SEED_PASSWORD;
    if (!initialPassword) throw new Error('Set ADMIN_SEED_PASSWORD before creating the initial admin.');
    await db.user.create({ data: {
      email: 'admin@ziviplus.com', role: Role.ADMIN, passwordHash: await bcrypt.hash(initialPassword, 12),
    } });
  }
  await db.user.upsert({where:{email:'pharmacy@medigo.local'},update:{passwordHash},create:{email:'pharmacy@medigo.local',passwordHash,role:Role.PHARMACY,pharmacyId:apollo.id}});
  await db.user.upsert({where:{email:'delivery@medigo.local'},update:{passwordHash},create:{email:'delivery@medigo.local',passwordHash,role:Role.DELIVERY,deliveryPartnerId:rider.id}});
  const customer = await db.customer.upsert({where:{phone:'+919876543210'},update:{name:'Priya Raman'},create:{phone:'+919876543210',name:'Priya Raman'}});
  await db.user.upsert({where:{email:'ramesh.delivery@medigo.local'},update:{passwordHash},create:{email:'ramesh.delivery@medigo.local',passwordHash,role:Role.DELIVERY,deliveryPartnerId:rider2.id}});
  await db.user.upsert({where:{email:'vikram.delivery@medigo.local'},update:{passwordHash},create:{email:'vikram.delivery@medigo.local',passwordHash,role:Role.DELIVERY,deliveryPartnerId:rider3.id}});
  await db.user.upsert({where:{email:'karthik.delivery@medigo.local'},update:{passwordHash},create:{email:'karthik.delivery@medigo.local',passwordHash,role:Role.DELIVERY,deliveryPartnerId:rider4.id,active:false}});

  await db.user.upsert({where:{email:'customer@medigo.local'},update:{passwordHash},create:{email:'customer@medigo.local',passwordHash,role:Role.CUSTOMER,customerId:customer.id}});
  const homeAddress = await db.address.findFirst({ where: { customerId: customer.id, label: 'Home' } });
  const latestAddress = await db.address.findFirst({ where: { customerId: customer.id }, orderBy: { createdAt: 'desc' } });
  const homeAddressData = {
    line1: '12, Gandhi Street',
    area: 'Adyar',
    city: 'Chennai',
    postalCode: '600020',
    receiverName: 'Priya Raman',
    receiverPhone: '9876543210',
    isDefault: true,
  };
  const homeCreatedAt = new Date(Math.max(Date.now(), (latestAddress?.createdAt.getTime() || 0) + 1000));
  if (homeAddress) {
    await db.address.update({ where: { id: homeAddress.id }, data: { ...homeAddressData, createdAt: homeCreatedAt } });
  } else {
    await db.address.create({
      data: { customerId: customer.id, label: 'Home', ...homeAddressData, createdAt: homeCreatedAt }
    });
  }

  const ensureOrder = async (
    publicId: string,
    status: 'NEW'|'ASSIGNED'|'READY'|'ESTIMATED'|'IN_DELIVERY'|'DELIVERED'|'FAILED_DELIVERY',
    notes: string[],
    address?: string,
    partnerId?: string,
    pharmacyId: string = apollo.id
  ) => {
    if (await db.order.findUnique({where:{publicId}})) return;
    await db.order.create({data:{
      publicId,status,customer:{connect:{id:customer.id}},
      ...(address?{address:{create:{line1:address,area:address.split(',')[0],city:'Chennai',customer:{connect:{id:customer.id}}}}}:{}),
      items:{create:{description:'Prescription medicines package',quantity:1}},
      statusHistory:{
        create: [
          ...notes.map((n, i) => ({
            toStatus: i === notes.length - 1 ? status : 'READY',
            note: n,
            createdAt: new Date(Date.now() - (notes.length - i) * 1800_000)
          }))
        ]
      },
      ...(status!=='NEW'&&status!=='ESTIMATED'?{pharmacyAssignments:{create:{pharmacyId}}}:{}),
      ...(partnerId?{deliveryAssignments:{create:{partnerId,active:status!=='DELIVERED'}}}:{}),
      ...(status==='ESTIMATED'?{estimates:{create:{version:1,total:new Prisma.Decimal('125.50'),expiresAt:new Date(Date.now()+86400000),items:{create:{description:'Synthetic sample item',quantity:1,unitPrice:new Prisma.Decimal('125.50'),lineTotal:new Prisma.Decimal('125.50')}}}}}:{}),
    }});
  };
  await ensureOrder('MG-DEMO001','NEW',['Synthetic intake order']);
  await ensureOrder('MG-DEMO002','ASSIGNED',['Synthetic intake order','Assigned to Apollo Pharmacy'],'Adyar, Chennai');
  await ensureOrder('MG-DEMO003','READY',['Synthetic intake order','Assigned to pharmacy','Prepared','Ready for pickup'],'Adyar, Chennai',rider.id);
  await ensureOrder('MG-DEMO004','ESTIMATED',['Synthetic intake order','Assigned to pharmacy','Prescription review','Estimate sent']);
  
  // MG-DEMO005: Packed and ready at Wellness Forever, awaiting delivery assignment
  await ensureOrder('MG-DEMO005','READY',['Prescription validated','Medicines packed by pharmacy','Ready for delivery pickup'],'Besant Nagar, Chennai',undefined,'seed-wellness');
  
  // MG-DEMO006: In active delivery by Sanjay Kumar
  await ensureOrder('MG-DEMO006','IN_DELIVERY',['Prescription validated','Packed by pharmacy','Picked up by rider','Out for delivery to customer'],'T. Nagar, Chennai',rider.id);
  
  // MG-DEMO007: Completed delivery by Vikram Sethi
  await ensureOrder('MG-DEMO007','DELIVERED',['Prescription intake','Prepared','Picked up by Vikram Sethi','Delivered successfully to customer door'],'Velachery, Chennai',rider3.id);
  const deliveredDemoOrder = await db.order.findUnique({ where: { publicId: 'MG-DEMO007' }, select: { id: true } });
  if (deliveredDemoOrder) {
    await db.order.update({
      where: { id: deliveredDemoOrder.id },
      data: { paymentMethod: 'ONLINE', paymentStatus: 'PAID', paymentRef: null },
    });
    await db.orderItem.deleteMany({ where: { orderId: deliveredDemoOrder.id } });
    await db.orderItem.createMany({
      data: [
        { orderId: deliveredDemoOrder.id, description: 'Paracetamol 500 mg', quantity: 2 },
        { orderId: deliveredDemoOrder.id, description: 'Vitamin C 500 mg', quantity: 1 },
      ],
    });
    const deliveredDemoEstimate = await db.estimate.findFirst({
      where: { orderId: deliveredDemoOrder.id },
      orderBy: { version: 'desc' },
    });
    const demoEstimateItems = [
      { description: 'Paracetamol 500 mg', quantity: 2, unitPrice: new Prisma.Decimal('20.00'), lineTotal: new Prisma.Decimal('40.00') },
      { description: 'Vitamin C 500 mg', quantity: 1, unitPrice: new Prisma.Decimal('120.00'), lineTotal: new Prisma.Decimal('120.00') },
    ];
    if (deliveredDemoEstimate) {
      await db.estimate.update({
        where: { id: deliveredDemoEstimate.id },
        data: {
          total: new Prisma.Decimal('160.00'),
          items: {
            deleteMany: {},
            create: demoEstimateItems,
          },
        },
      });
    } else {
      await db.estimate.create({
        data: {
          orderId: deliveredDemoOrder.id,
          version: 1,
          total: new Prisma.Decimal('160.00'),
          items: { create: demoEstimateItems },
        },
      });
    }
  }
  
  // MG-DEMO008: Failed delivery case for issues section
  await ensureOrder('MG-DEMO008','FAILED_DELIVERY',['Intake created','Packed by pharmacy','Out for delivery','Customer phone unreachable at destination gate after 3 attempts'],'Thiruvanmiyur, Chennai',rider3.id);

  // Seed active Service Areas and provider assignments for medicine delivery
  const seededServiceAreas = [
    { name: 'Adyar Service Zone', city: 'Chennai', locality: 'Adyar', postalCode: '600020' },
    { name: 'Besant Nagar Service Zone', city: 'Chennai', locality: 'Besant Nagar', postalCode: '600090' },
    { name: 'T. Nagar Service Zone', city: 'Chennai', locality: 'T. Nagar', postalCode: '600017' },
    { name: 'Thiruvanmiyur Service Zone', city: 'Chennai', locality: 'Thiruvanmiyur', postalCode: '600041' },
    { name: 'Velachery Service Zone', city: 'Chennai', locality: 'Velachery', postalCode: '600042' },
    { name: 'Coimbatore RS Puram Zone', city: 'Coimbatore', locality: 'RS Puram', postalCode: '641001' },
    { name: 'Dindigul Central Zone', city: 'Dindigul', locality: 'Dindigul Town', postalCode: '624001' },
    { name: 'Dindigul Nagal Nagar Zone', city: 'Dindigul', locality: 'Nagal Nagar', postalCode: '624003' },
  ];
  const activePharmacyIds = [apollo.id, 'seed-wellness'];
  const activeDeliveryPartnerIds = [rider.id, rider2.id, rider3.id];
  for (const areaDef of seededServiceAreas) {
    const area = await db.serviceArea.upsert({
      where: {
        city_locality_postalCode: {
          city: areaDef.city,
          locality: areaDef.locality,
          postalCode: areaDef.postalCode,
        },
      },
      update: { name: areaDef.name, active: true },
      create: { ...areaDef, active: true },
    });
    await db.pharmacyServiceArea.createMany({
      data: activePharmacyIds.map((pharmacyId) => ({ serviceAreaId: area.id, pharmacyId })),
      skipDuplicates: true,
    });
    await db.deliveryPartnerServiceArea.createMany({
      data: activeDeliveryPartnerIds.map((deliveryPartnerId) => ({ serviceAreaId: area.id, deliveryPartnerId })),
      skipDuplicates: true,
    });
  }

  console.log('Seed complete. Demo accounts: admin@, pharmacy@, delivery@, customer@medigo.local / ChangeMe123!');
}
main().finally(()=>db.$disconnect());
