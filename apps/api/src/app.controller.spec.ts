import {
 AppController,
 classifyOrderToBucket,
 isOrderCancelled,
 isOrderRejected,
 pharmacyFilterWhere,
 pharmacyOrderScope,
 transitions,
} from './app.controller';
import { PostalCodeNearbyService, type PostalCodeLocation } from './postal-code-nearby.service';
import { createHash } from 'crypto';
import * as bcrypt from 'bcrypt';
import { OnboardingDataService } from './onboarding-data.service';

describe('admin document numbers',()=>{
 const current=new OnboardingDataService(Buffer.alloc(32,1).toString('base64'));
 const previous=new OnboardingDataService(Buffer.alloc(32,2).toString('base64'));
 const unreadable=previous.encrypt('old-value');
 it('keeps both admin lists readable when individual fields cannot be authenticated',async()=>{
  const good=current.encrypt('readable');
  const db:any={
   pharmacy:{findMany:async()=>[{panNumberEncrypted:unreadable},{panNumberEncrypted:good}]},
   deliveryPartner:{findMany:async()=>[{identityDocumentRefEncrypted:good,panNumberEncrypted:null,drivingLicenseRefEncrypted:unreadable}]}
  };
  const controller=new AppController(db,{} as any,{} as any,{} as any,current,{} as any);
  expect(await controller.pharmacies()).toEqual([{panNumber:null},{panNumber:'readable'}]);
  expect(await controller.partners()).toEqual([{
   identityDocumentRef:'readable',panNumber:'',drivingLicenseRef:null,
   hasIdentityDocumentUpload:false,hasPanDocumentUpload:false,hasDrivingLicenseUpload:false
  }]);
 });
 it('requires manual verification when replacing an unreadable licence',async()=>{
  const db:any={deliveryPartner:{findUnique:async()=>({drivingLicenseRefEncrypted:unreadable})}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,current,{} as any);
  await expect(controller.updatePartner('partner',{drivingLicenseRef:'TN0120110123456'},{}))
   .rejects.toThrow('manually checked');
 });
});
describe('admin audit filters',()=>{
 it('searches audit fields and paginates within an inclusive date range',async()=>{
  const db:any={auditLog:{
   findMany:jest.fn().mockResolvedValue([{id:'audit-1'}]),
   count:jest.fn().mockResolvedValue(1)
  }};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  const result=await controller.audit(' delivery ','2026-11-17','2026-11-18','2','25');
  const where={
   OR:[
    {action:{contains:'delivery',mode:'insensitive'}},
    {resourceType:{contains:'delivery',mode:'insensitive'}},
    {resourceId:{contains:'delivery',mode:'insensitive'}},
    {actorId:{contains:'delivery',mode:'insensitive'}}
   ],
   createdAt:{gte:new Date('2026-11-17T00:00:00.000Z'),lt:new Date('2026-11-19T00:00:00.000Z')}
  };
  expect(db.auditLog.findMany).toHaveBeenCalledWith({where,skip:25,take:25,orderBy:{createdAt:'desc'}});
  expect(db.auditLog.count).toHaveBeenCalledWith({where});
  expect(result).toEqual({data:[{id:'audit-1'}],total:1,page:2,pageSize:25});
 });
 it('rejects reversed audit dates before querying',async()=>{
  const db:any={auditLog:{findMany:jest.fn(),count:jest.fn()}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.audit('', '2026-11-19','2026-11-18')).rejects.toThrow('Audit start date must be on or before end date');
  expect(db.auditLog.findMany).not.toHaveBeenCalled();
 });
});
describe('admin financial transaction ledger',()=>{
 it('normalizes all transaction sources and applies search and date filters',async()=>{
  const paymentDate=new Date('2026-03-03T12:00:00.000Z');
  const db:any={
   order:{
    findMany:jest.fn()
     .mockResolvedValueOnce([{id:'order-1',publicId:'MG-1',paymentStatus:'PAID',paymentMethod:'CARD',paymentRef:'PAY-1',finalTotal:120,currency:'INR',updatedAt:paymentDate,customer:{name:'Mina',phone:'9000000000'}}])
     .mockResolvedValueOnce([{id:'order-4',publicId:'MG-4',refundStatus:'REFUNDED',refundAmount:20,refundReference:'REF-4',currency:'INR',updatedAt:paymentDate,customer:{name:'Mina',phone:'9000000000'}}]),
    count:jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(1),
    aggregate:jest.fn()
     .mockResolvedValueOnce({_count:{_all:1},_sum:{finalTotal:120}})
     .mockResolvedValueOnce({_count:{_all:1},_sum:{refundAmount:20}})
   },
   pharmacySettlementRecord:{
    findMany:jest.fn().mockResolvedValue([{id:'settlement-1',amount:80,reference:'BANK-1',createdAt:paymentDate,order:{id:'order-2',publicId:'MG-2',currency:'INR',customer:{name:'Mina',phone:'9000000000'},pharmacyAssignments:[{pharmacy:{name:'Care Pharmacy'}}]}}]),
    count:jest.fn().mockResolvedValue(1),
    aggregate:jest.fn().mockResolvedValue({_count:{_all:1},_sum:{amount:80}})
   },
   deliveryPayout:{
    findMany:jest.fn().mockResolvedValue([{id:'payout-1',payoutReference:'PAY-OUT-1',amount:40,currency:'INR',status:'PAID',settlementReference:'UTR-1',failureReason:null,updatedAt:paymentDate,partner:{name:'Ravi',phone:'9111111111'}}]),
    count:jest.fn().mockResolvedValue(1),
    aggregate:jest.fn().mockResolvedValue({_count:{_all:1},_sum:{amount:40}})
   }
  };
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  const result=await controller.adminTransactions('ALL','','MG','2026-03-01','2026-03-03');

  expect(result.total).toBe(4);
  expect(result.data).toEqual(expect.arrayContaining([
   expect.objectContaining({type:'CUSTOMER_PAYMENT',partyName:'Mina',orderPublicId:'MG-1',status:'PAID',amount:120,reference:'PAY-1',method:'CARD'}),
   expect.objectContaining({type:'PHARMACY_SETTLEMENT',partyName:'Care Pharmacy',orderPublicId:'MG-2',status:'PAID',amount:80}),
   expect.objectContaining({type:'DELIVERY_PAYOUT',partyName:'Ravi',payoutReference:'PAY-OUT-1',status:'PAID',amount:40}),
   expect.objectContaining({type:'REFUND',partyName:'Mina',orderPublicId:'MG-4',status:'REFUNDED',amount:20})
  ]));
  expect(result.summary).toEqual({
   customer:{count:1,amount:120},
   pharmacy:{count:1,amount:80},
   deliveryPartner:{count:1,amount:40},
   refunds:{count:1,amount:20}
  });
  expect(db.order.findMany).toHaveBeenNthCalledWith(1,expect.objectContaining({
   where:expect.objectContaining({
    paymentStatus:{notIn:['PENDING']},
    updatedAt:{gte:new Date('2026-03-01T00:00:00.000Z'),lt:new Date('2026-03-04T00:00:00.000Z')},
    OR:expect.arrayContaining([{publicId:{contains:'MG',mode:'insensitive'}}])
   })
  }));
  expect(db.pharmacySettlementRecord.findMany).toHaveBeenCalledWith(expect.objectContaining({
   where:expect.objectContaining({createdAt:{gte:new Date('2026-03-01T00:00:00.000Z'),lt:new Date('2026-03-04T00:00:00.000Z')}})
  }));
 });
 it('rejects invalid date ranges before querying transaction sources',async()=>{
  const db:any={};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.adminTransactions('ALL','','','2026-03-04','2026-03-03')).rejects.toThrow('Transaction start date must be on or before end date');
  await expect(controller.adminTransactions('UNKNOWN')).rejects.toThrow('Invalid financial transaction type');
 });
});
describe('order transition rules',()=>{
 it('allows only the estimate approval path to preparation',()=>{expect(transitions.ESTIMATED).toContain('APPROVED');expect(transitions.ESTIMATED).not.toContain('PREPARING');expect(transitions.APPROVED).toContain('PREPARING')});
 it('makes terminal order states non-transitionable',()=>{expect(transitions.DELIVERED).toHaveLength(0);expect(transitions.CANCELLED).toHaveLength(0);expect(transitions.UNAVAILABLE).toHaveLength(0)});
 it('routes a ready order through active delivery',()=>{expect(transitions.READY).toEqual(expect.arrayContaining(['IN_DELIVERY','CANCELLED']))});
 it('allows a new order to move directly to quotation received',()=>{expect(transitions.NEW).toContain('QUOTATION_RECEIVED')});
 it('dispatches an order only after pharmacy confirmation changes it to READY',async()=>{
  const order={id:'order-1',status:'PREPARING',customerId:'customer-1',pharmacyAssignments:[{pharmacyId:'pharmacy-1'}],deliveryAssignments:[]};
  const tx:any={
   order:{findUnique:jest.fn().mockResolvedValue(order),updateMany:jest.fn().mockResolvedValue({count:1}),findUniqueOrThrow:jest.fn().mockResolvedValue({...order,status:'READY'})},
   orderStatusHistory:{create:jest.fn().mockResolvedValue({})},
   auditLog:{create:jest.fn().mockResolvedValue({})},
   customerNotification:{create:jest.fn().mockResolvedValue({})}
  };
  const dispatch={broadcastOrderOffers:jest.fn().mockResolvedValue(undefined)};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any,undefined,undefined,dispatch as any);
  await expect(controller.setStatus('order-1',{status:'READY'} as any,{
   user:{role:'PHARMACY',sub:'pharmacy-user',pharmacyId:'pharmacy-1'}
  })).resolves.toMatchObject({status:'READY'});
  expect(tx.order.updateMany).toHaveBeenCalledWith({
   where:{id:'order-1',status:'PREPARING'},data:{status:'READY'}
  });
  expect(dispatch.broadcastOrderOffers).toHaveBeenCalledWith('order-1');
 });
 it('records failed delivery as a distinct terminal delivery outcome',()=>{expect(transitions.IN_DELIVERY).toContain('FAILED_DELIVERY')});
 it('does not dispatch delivery after estimate acceptance or when preparation starts',async()=>{
  const estimate={id:'estimate-1',expiresAt:new Date(Date.now()+60_000)};
  const orderState:any={id:'order-1',publicId:'MG-001',customerId:'customer-1',status:'ESTIMATED',pharmacyAssignments:[]};
  const tx:any={
   order:{
    findUnique:jest.fn().mockImplementation(async()=>({...orderState,estimates:[estimate]})),
    updateMany:jest.fn().mockImplementation(async({where,data}:any)=>{
     if(orderState.status!==where.status)return {count:0};
     orderState.status=data.status;
     return {count:1};
    }),
    update:jest.fn().mockImplementation(async({data}:any)=>Object.assign(orderState,data)),
    findUniqueOrThrow:jest.fn().mockImplementation(async()=>({...orderState}))
   },
   customerDecision:{create:jest.fn().mockResolvedValue({})},
   orderStatusHistory:{create:jest.fn().mockResolvedValue({})},
   customerNotification:{create:jest.fn().mockResolvedValue({})},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const dispatch={broadcastOrderOffers:jest.fn().mockResolvedValue(undefined)};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any,undefined,undefined,dispatch as any);

  await controller.decision('order-1',{estimateId:'estimate-1',decision:'APPROVED'} as any,{
   user:{sub:'customer-user',role:'CUSTOMER',customerId:'customer-1'}
  });
  expect(orderState.status).toBe('APPROVED');
  expect(tx.order.updateMany).toHaveBeenLastCalledWith({
   where:{id:'order-1',status:'ESTIMATED'},data:{status:'APPROVED'}
  });
  expect(dispatch.broadcastOrderOffers).not.toHaveBeenCalled();

  const checkout=await controller.checkoutOrder('order-1',{paymentMethod:'COD'} as any,{
   user:{sub:'customer-user',role:'CUSTOMER',customerId:'customer-1'}
  });
  expect(orderState.status).toBe('PREPARING');
  expect(checkout.order.status).toBe('PREPARING');
  expect(dispatch.broadcastOrderOffers).not.toHaveBeenCalled();
  expect(tx.order.updateMany).toHaveBeenLastCalledWith({
   where:{id:'order-1',status:'APPROVED'},data:{status:'PREPARING'}
  });
 });
 it('does not allow a stale concurrent transition to overwrite the current order status',async()=>{
  const tx:any={order:{updateMany:jest.fn().mockResolvedValue({count:0})}};
  const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect((controller as any).move(tx,{id:'order-1',status:'READY'},'IN_DELIVERY','partner-user')).rejects.toThrow('order changed');
  expect(tx.order.updateMany).toHaveBeenCalledWith({where:{id:'order-1',status:'READY'},data:{status:'IN_DELIVERY'}});
 });
 it('includes the completed delivery partner on delivered order details',async()=>{
  const completedAssignment={active:false,partner:{id:'partner-1',name:'Vikram Sethi',phone:'+919840166542'}};
  const order={id:'order-1',status:'DELIVERED',customerId:'customer-1',pharmacyAssignments:[],deliveryAssignments:[completedAssignment]};
  const db:any={order:{findUnique:jest.fn().mockResolvedValue(order)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  const result=await controller.getOrder('order-1',{user:{role:'ADMIN',sub:'admin-1'}});

  expect(result.deliveryAssignments).toEqual([completedAssignment]);
 });
});

describe('customer tracking route',()=>{
 it('does not expose tracking for another customer order',async()=>{
  const db:any={order:{findFirst:jest.fn().mockResolvedValue(null)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.getCustomerTrackingRoute('order-1',{
   user:{role:'CUSTOMER',sub:'customer-user',customerId:'customer-1'}
  })).rejects.toThrow('Not Found');
  expect(db.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
   where:{id:'order-1',customerId:'customer-1'}
  }));
 });

 it('does not provide route data before payment confirmation',async()=>{
  const db:any={order:{findFirst:jest.fn().mockResolvedValue({
   id:'order-1',status:'NEW',paymentStatus:'PENDING',address:{}
  })}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.getCustomerTrackingRoute('order-1',{
   user:{role:'CUSTOMER',sub:'customer-user',customerId:'customer-1'}
  })).rejects.toThrow('Live tracking becomes available after payment is confirmed.');
 });

 it('returns a road route and traffic-aware ETA from the latest partner location',async()=>{
  const previousKey=process.env.GOOGLE_MAPS_SERVER_API_KEY;
  process.env.GOOGLE_MAPS_SERVER_API_KEY='test-maps-key';
  const fetchSpy=jest.spyOn(global,'fetch').mockResolvedValue({
   ok:true,
   json:async()=>({
    status:'OK',
    routes:[{
     overview_polyline:{points:'_p~iF~ps|U_ulLnnqC_mqNvxq`@'},
     legs:[{distance:{value:1600},duration:{value:600},duration_in_traffic:{value:720}}]
    }]
   })
  } as Response);
  const db:any={order:{findFirst:jest.fn().mockResolvedValue({
   id:'order-1',status:'IN_DELIVERY',paymentStatus:'PAID',
   address:{latitude:13.05,longitude:80.25},
   pharmacyAssignments:[],
   deliveryAssignments:[{locations:[{
    latitude:13,longitude:80,recordedAt:new Date('2026-03-20T10:00:00.000Z')
   }]}]
  })}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  try{
   const route=await controller.getCustomerTrackingRoute('order-1',{
    user:{role:'CUSTOMER',sub:'customer-user',customerId:'customer-1'}
   });
   expect(route).toMatchObject({
    origin:{latitude:13,longitude:80},
    destination:{latitude:13.05,longitude:80.25},
    distanceMeters:1600,
    durationSeconds:720,
    originType:'DELIVERY_PARTNER',
    path:expect.arrayContaining([{latitude:38.5,longitude:-120.2}])
   });
   expect(fetchSpy).toHaveBeenCalledTimes(1);
  }finally{
   fetchSpy.mockRestore();
   if(previousKey===undefined)delete process.env.GOOGLE_MAPS_SERVER_API_KEY;
   else process.env.GOOGLE_MAPS_SERVER_API_KEY=previousKey;
  }
 });

 it('allows admins to request a road route for an order',async()=>{
  const previousKey=process.env.GOOGLE_MAPS_SERVER_API_KEY;
  process.env.GOOGLE_MAPS_SERVER_API_KEY='test-maps-key';
  const fetchSpy=jest.spyOn(global,'fetch').mockResolvedValue({
   ok:true,
   json:async()=>({
    status:'OK',
    routes:[{
     overview_polyline:{points:'_p~iF~ps|U_ulLnnqC_mqNvxq`@'},
     legs:[{distance:{value:1600},duration:{value:600}}]
    }]
   })
  } as Response);
  const db:any={order:{findFirst:jest.fn().mockResolvedValue({
   id:'order-1',status:'IN_DELIVERY',paymentStatus:'PAID',
   address:{latitude:13.05,longitude:80.25},
   pharmacyAssignments:[],
   deliveryAssignments:[{locations:[{
    latitude:13,longitude:80,recordedAt:new Date('2026-03-20T10:00:00.000Z')
   }]}]
  })}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  try{
   await expect(controller.getCustomerTrackingRoute('order-1',{
    user:{role:'ADMIN',sub:'admin-1'}
   })).resolves.toMatchObject({
    origin:{latitude:13,longitude:80},
    destination:{latitude:13.05,longitude:80.25},
    path:expect.any(Array)
   });
   expect(db.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where:{id:'order-1'}
   }));
  }finally{
   fetchSpy.mockRestore();
   if(previousKey===undefined)delete process.env.GOOGLE_MAPS_SERVER_API_KEY;
   else process.env.GOOGLE_MAPS_SERVER_API_KEY=previousKey;
  }
 });
});

describe('admin workflow counts',()=>{
 it('counts unassigned prescription requests and pharmacy estimates separately',async()=>{
  const db:any={order:{count:jest.fn().mockResolvedValueOnce(3).mockResolvedValueOnce(2)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.adminWorkflowCounts()).resolves.toEqual({
   prescriptionRequests:3,
   pharmacyQuotations:2
  });
  expect(db.order.count).toHaveBeenNthCalledWith(1,{where:{pharmacyRouting:null,OR:[
   {status:{in:['PRESCRIPTION_SUBMITTED','ADMIN_REVIEW','NEW']}},
   {status:'NEEDS_DETAILS',assignedPharmacyId:null,pharmacyAssignments:{none:{}}}
  ]}});
  expect(db.order.count).toHaveBeenNthCalledWith(2,{
   where:{status:{in:['AWAITING_CUSTOMER_APPROVAL','ADMIN_APPROVED_QUOTATION']}}
  });
 });
});

describe('delivery registration setup profile',()=>{
 it('returns only safe pending profile details for setup-token applicants',async()=>{
  const application={
   id:'application-1',name:'Mira Patel',phone:'+919876543210',addressLine1:'12 Lake Road',
   area:'North Park',city:'Pune',state:'Maharashtra',postalCode:'411001',vehicleType:'CYCLE',
   panNumberEncrypted:'encrypted-pan',identityDocumentRefEncrypted:'encrypted-id',
   status:'PENDING',reviewedAt:null,user:{email:'mira@example.test'}
  };
  const db:any={registrationApplication:{findFirst:jest.fn().mockResolvedValue(application)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  const result=await controller.deliveryProfile({user:{sub:'user-1',registrationSetup:true}});

  expect(db.registrationApplication.findFirst).toHaveBeenCalledWith({
   where:{userId:'user-1',role:'DELIVERY'},include:{user:{select:{email:true}}}
  });
  expect(result).toMatchObject({
   id:'application-1',name:'Mira Patel',phone:'+919876543210',email:'mira@example.test',
   addressLine1:'12 Lake Road',area:'North Park',city:'Pune',state:'Maharashtra',postalCode:'411001',
   vehicleType:'CYCLE',active:false,available:false,registrationStatus:'PENDING',reviewedAt:null,registrationRequired:true
  });
  expect(result).not.toHaveProperty('panNumberEncrypted');
 });
 it('marks a complete pending application as submitted without exposing document data',async()=>{
  const application={
   id:'application-1',name:'Mira Patel',phone:'+919876543210',addressLine1:'12 Lake Road',
   area:'North Park',city:'Pune',state:'Maharashtra',postalCode:'411001',vehicleType:'E_BIKE',
   identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted-id',panNumberEncrypted:'encrypted-pan',
   drivingLicenseRefEncrypted:'encrypted-license',identityDocumentFileKey:'identity-key',panDocumentFileKey:'pan-key',
   drivingLicenseFileKey:'license-key',ageConfirmed:true,status:'PENDING',reviewedAt:null,user:{email:'mira@example.test'}
  };
  const db:any={registrationApplication:{findFirst:jest.fn().mockResolvedValue(application)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  const result=await controller.deliveryProfile({user:{sub:'user-1',registrationSetup:true}});

  expect(result).toMatchObject({active:false,registrationStatus:'PENDING',registrationRequired:false});
  expect(result).not.toHaveProperty('identityDocumentFileKey');
  expect(result).not.toHaveProperty('drivingLicenseRefEncrypted');
  expect(result).not.toHaveProperty('identityDocumentRefEncrypted');
 });
 it('returns rejected status to the applicant without exposing registration documents',async()=>{
  const reviewedAt=new Date('2026-10-26T10:00:00.000Z');
  const application={
   id:'application-1',name:'Mira Patel',phone:'+919876543210',status:'REJECTED',reviewedAt,
   identityDocumentRefEncrypted:'encrypted-id',user:{email:'mira@example.test'}
  };
  const db:any={registrationApplication:{findFirst:jest.fn().mockResolvedValue(application)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  const result=await controller.deliveryProfile({user:{sub:'user-1',registrationSetup:true}});

  expect(result).toMatchObject({registrationStatus:'REJECTED',reviewedAt,registrationRequired:false});
  expect(result).not.toHaveProperty('identityDocumentRefEncrypted');
 });
});

describe('admin customer support updates',()=>{
 it('resolves a query, stores feedback, audits the action, and notifies the customer',async()=>{
  const query={id:'query-1',customerId:'customer-1'};
  const updated={...query,status:'RESOLVED',feedback:'We have addressed your concern.'};
  const db:any={
   customerSupportMessage:{
    findUnique:jest.fn().mockResolvedValue(query),
    update:jest.fn().mockResolvedValue(updated)
   },
   auditLog:{create:jest.fn().mockResolvedValue({})},
   customerNotification:{create:jest.fn().mockResolvedValue({})}
  };
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.updateCustomerSupportQuery('query-1',{
   status:'RESOLVED',feedback:'  We have addressed your concern.  '
  },{user:{sub:'admin-1'}})).resolves.toBe(updated);

  expect(db.customerSupportMessage.update).toHaveBeenCalledWith({
   where:{id:'query-1'},
   data:{status:'RESOLVED',feedback:'We have addressed your concern.',feedbackSentAt:expect.any(Date),resolvedAt:expect.any(Date)}
  });
  expect(db.customerNotification.create).toHaveBeenCalledWith({data:{
   customerId:'customer-1',type:'SUPPORT_RESPONSE',title:'Response to your support query',message:'We have addressed your concern.'
  }});
  expect(db.auditLog.create).toHaveBeenCalledWith({data:{
   actorId:'admin-1',action:'CUSTOMER_SUPPORT_UPDATE',resourceType:'CustomerSupportMessage',resourceId:'query-1',
   metadata:{status:'RESOLVED',feedbackSent:true}
  }});
 });

 it('reopens a query and clears its resolved timestamp',async()=>{
  const query={id:'query-1',customerId:'customer-1'};
  const db:any={
   customerSupportMessage:{
    findUnique:jest.fn().mockResolvedValue(query),
    update:jest.fn().mockResolvedValue({...query,status:'OPEN'})
   },
   auditLog:{create:jest.fn().mockResolvedValue({})},
   customerNotification:{create:jest.fn().mockResolvedValue({})}
  };
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await controller.updateCustomerSupportQuery('query-1',{status:'OPEN'},{user:{sub:'admin-1'}});

  expect(db.customerSupportMessage.update).toHaveBeenCalledWith({
   where:{id:'query-1'},data:{status:'OPEN',resolvedAt:null}
  });
  expect(db.customerNotification.create).not.toHaveBeenCalled();
 });
});

describe('admin registration review details',()=>{
 it('returns all submitted delivery verification fields decrypted and omits encrypted storage columns',async()=>{
  const applications=[
   {
    id:'application-1',role:'DELIVERY',name:'Vikram Sethi',phone:'+919840166542',
    identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted-id',
    panNumberEncrypted:'encrypted-pan',drivingLicenseRefEncrypted:'encrypted-license',
    user:{email:'vikram@example.test'}
   },
   {
    id:'application-2',role:'PHARMACY',name:'Apollo contact',organizationName:'Apollo Pharmacy',
    identityDocumentRefEncrypted:null,panNumberEncrypted:null,drivingLicenseRefEncrypted:null,
    user:{email:'pharmacy@example.test'}
   }
  ];
  const db:any={registrationApplication:{findMany:jest.fn().mockResolvedValue(applications)}};
  const onboardingData:any={decrypt:jest.fn((value:string|null)=>value?`revealed-${value}`:'')};
  const controller=new AppController(db,{} as any,{} as any,{} as any,onboardingData,{} as any);

  const result=await controller.registrations();

  const registrationQuery=db.registrationApplication.findMany.mock.calls[0][0];
  expect(registrationQuery.where.status).toBe('PENDING');
  expect(registrationQuery.where.OR).toEqual(expect.arrayContaining([
   expect.objectContaining({role:{not:'DELIVERY'}}),
   expect.objectContaining({
    role:'DELIVERY',addressLine1:{not:null},area:{not:null},city:{not:null},state:{not:null},
    postalCode:{not:null},identityDocumentRefEncrypted:{not:null},panNumberEncrypted:{not:null},
    ageConfirmed:true,vehicleType:{in:['E_BIKE','TWO_WHEELER']},
    identityDocumentFileKey:{not:null},panDocumentFileKey:{not:null},drivingLicenseFileKey:{not:null}
   })
  ]));
  expect(result[0]).toMatchObject({
   identityDocumentRef:'revealed-encrypted-id',
   panNumber:'revealed-encrypted-pan',
   drivingLicenseRef:'revealed-encrypted-license',
   user:{email:'vikram@example.test'}
  });
  expect(result[0]).not.toHaveProperty('identityDocumentRefEncrypted');
  expect(result[0]).not.toHaveProperty('panNumberEncrypted');
  expect(result[1]).not.toHaveProperty('panNumber');
  expect(onboardingData.decrypt).toHaveBeenCalledTimes(3);
 });
});

describe('admin notification history and read state',()=>{
 it('returns the requested history page together with total and unread counts',async()=>{
  const data=[{id:'notification-51',readAt:new Date()}];
  const db:any={adminNotification:{
   findMany:jest.fn().mockResolvedValue(data),
   count:jest.fn().mockResolvedValueOnce(76).mockResolvedValueOnce(4)
  }};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.adminNotifications({user:{sub:'admin-1'}},'2','50')).resolves.toEqual({
   data,total:76,page:2,limit:50,unreadCount:4
  });

  expect(db.adminNotification.findMany).toHaveBeenCalledWith({
   where:{recipientId:'admin-1'},orderBy:{createdAt:'desc'},skip:50,take:50
  });
  expect(db.adminNotification.count).toHaveBeenNthCalledWith(2,{
   where:{recipientId:'admin-1',readAt:null}
  });
 });

 it('limits the notification bar to actionable admin alerts when requested',async()=>{
  const db:any={adminNotification:{
   findMany:jest.fn().mockResolvedValue([]),
   count:jest.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(0)
  }};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await controller.adminNotifications({user:{sub:'admin-1'}},'1','50','true');

  expect(db.adminNotification.findMany).toHaveBeenCalledWith({
   where:{
    recipientId:'admin-1',
    type:{in:expect.arrayContaining(['PHARMACY_REGISTRATION_SUBMITTED','DELIVERY_REGISTRATION_SUBMITTED','DELIVERY_ORDER_FAILED','ORDER_NEEDS_DETAILS','ORDER_UNAVAILABLE','CUSTOMER_SUPPORT_TICKET','DELIVERY_SUPPORT_TICKET','DELIVERY_EARNINGS_DISPUTE'])}
   },
   orderBy:{createdAt:'desc'},skip:0,take:50
  });
  expect(db.adminNotification.count).toHaveBeenNthCalledWith(1,expect.objectContaining({
   where:expect.objectContaining({type:expect.any(Object)})
  }));
  expect(db.adminNotification.count).toHaveBeenNthCalledWith(2,{
   where:{
    recipientId:'admin-1',
    type:{in:expect.arrayContaining([
     'PHARMACY_QUOTATION_RECEIVED',
     'CUSTOMER_APPROVED_QUOTATION',
     'CUSTOMER_REJECTED_QUOTATION',
     'PAYMENT_RECEIVED',
     'ORDER_READY_FOR_PICKUP',
     'DELIVERY_PARTNER_SIGNED_OUT'
    ])},
    readAt:null
   }
  });
 });

 it('notifies admins when a verified pharmacy application is submitted',async()=>{
  const application={id:'application-2',name:'Pharmacy Contact',organizationName:'Northside Pharmacy'};
  const tx:any={
   user:{create:jest.fn().mockResolvedValue({id:'pharmacy-user-1'})},
   registrationApplication:{create:jest.fn().mockResolvedValue(application)},
   auditLog:{create:jest.fn().mockResolvedValue({})},
   adminNotification:{createMany:jest.fn().mockResolvedValue({count:1})}
  };
  tx.user.findMany=jest.fn().mockResolvedValue([{id:'admin-1'}]);
  const db:any={
   user:{findUnique:jest.fn().mockResolvedValue(null)},
   $transaction:jest.fn((callback:any)=>callback(tx))
  };
  const messaging:any={consumeEmailVerification:jest.fn().mockResolvedValue(undefined)};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,messaging);

  await expect(controller.signup({
   email:'pharmacy@example.test',password:'pharmacy-password',role:'PHARMACY',name:'Pharmacy Contact',
   phone:'9876543210',organizationName:'Northside Pharmacy',area:'Adyar',emailVerificationToken:'verified-email-token'
  } as any,{ip:'127.0.0.1',headers:{}})).resolves.toEqual({pendingApproval:true,message:'Registration submitted for review'});

  expect(tx.adminNotification.createMany).toHaveBeenCalledWith({data:[expect.objectContaining({
   recipientId:'admin-1',type:'PHARMACY_REGISTRATION_SUBMITTED',
   resourceType:'RegistrationApplication',resourceId:'application-2'
  })]});
 });

 it('marks all unread notifications for the signed-in admin and returns the affected count',async()=>{
  const db:any={adminNotification:{updateMany:jest.fn().mockResolvedValue({count:3})}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.markAllAdminNotificationsRead({user:{sub:'admin-1'}})).resolves.toEqual({updated:3});
  expect(db.adminNotification.updateMany).toHaveBeenCalledWith({
   where:{
    recipientId:'admin-1',readAt:null,
    type:{in:expect.arrayContaining(['PHARMACY_REGISTRATION_SUBMITTED','DELIVERY_REGISTRATION_SUBMITTED','DELIVERY_ORDER_FAILED','ORDER_NEEDS_DETAILS','ORDER_UNAVAILABLE','CUSTOMER_SUPPORT_TICKET','DELIVERY_SUPPORT_TICKET','DELIVERY_EARNINGS_DISPUTE'])}
   },
   data:{readAt:expect.any(Date)}
  });
 });
});

describe('pharmacy settlement notifications',()=>{
 it('notifies the assigned pharmacy when admin records a settlement',async()=>{
  const order={
   id:'order-1',
   publicId:'MG-001',
   status:'DELIVERED',
   assignedPharmacyId:'pharmacy-1',
   pharmacySettlementAmount:450,
   partnerPrice:450,
   paymentStatus:'PAID',
   pharmacySettlementStatus:'PENDING',
   pharmacyAssignments:[]
  };
  const updatedOrder={...order,pharmacySettlementStatus:'SETTLED'};
  const tx:any={
   order:{
    findUnique:jest.fn().mockResolvedValueOnce(order).mockResolvedValueOnce(updatedOrder),
    updateMany:jest.fn().mockResolvedValue({count:1}),
    update:jest.fn().mockResolvedValue(updatedOrder)
   },
   pharmacySettlementRecord:{create:jest.fn().mockResolvedValue({id:'settlement-1',reference:'UTR-123'})},
   auditLog:{create:jest.fn().mockResolvedValue({})},
   pharmacyNotification:{create:jest.fn().mockResolvedValue({})}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.settlePharmacy('order-1',{settlementReference:'UTR-123'},{user:{sub:'admin-1'}})).resolves.toMatchObject({
   settled:true,
   order:updatedOrder,
   record:{id:'settlement-1'}
  });
  expect(tx.pharmacySettlementRecord.create).toHaveBeenCalledWith({data:expect.objectContaining({
   orderId:'order-1',amount:expect.anything(),method:'BANK_TRANSFER',reference:'UTR-123',actorId:'admin-1'
  })});
  expect(tx.pharmacyNotification.create).toHaveBeenCalledWith({data:{
   pharmacyId:'pharmacy-1',
   resourceType:'Order',
   resourceId:'order-1',
   type:'PHARMACY_PAYMENT_SETTLED',
   title:'Pharmacy payment marked as settled',
   message:'Payment of ₹450.00 for order MG-001 has been recorded by ZIVIPLUS admin via bank transfer. Reference: UTR-123.'
  }});
  expect(tx.auditLog.create).toHaveBeenCalled();
 });
 it('records cash settlements without requiring a transfer reference',async()=>{
  const order={
   id:'order-1',publicId:'MG-001',status:'DELIVERED',assignedPharmacyId:'pharmacy-1',
   pharmacySettlementAmount:450,partnerPrice:450,paymentStatus:'PAID',pharmacySettlementStatus:'PENDING',pharmacyAssignments:[]
  };
  const settledCashOrder={...order,pharmacySettlementStatus:'SETTLED'};
  const tx:any={
   order:{
    findUnique:jest.fn().mockResolvedValueOnce(order).mockResolvedValueOnce(settledCashOrder),
    updateMany:jest.fn().mockResolvedValue({count:1}),
    update:jest.fn().mockResolvedValue(settledCashOrder)
   },
   pharmacySettlementRecord:{create:jest.fn().mockResolvedValue({id:'settlement-cash'})},
   auditLog:{create:jest.fn().mockResolvedValue({})},
   pharmacyNotification:{create:jest.fn().mockResolvedValue({})}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.settlePharmacy('order-1',{method:'CASH',notes:'Cash received by pharmacy manager'},{user:{sub:'admin-1'}})).resolves.toMatchObject({settled:true});
  expect(tx.pharmacySettlementRecord.create).toHaveBeenCalledWith({data:expect.objectContaining({
   orderId:'order-1',amount:expect.anything(),method:'CASH',reference:null,notes:'Cash received by pharmacy manager',actorId:'admin-1'
  })});
  expect(tx.pharmacyNotification.create).toHaveBeenCalledWith({data:expect.objectContaining({
   message:'Payment of ₹450.00 for order MG-001 has been recorded by ZIVIPLUS admin via cash.'
  })});
 });
 it('requires a bank transfer reference and rejects the unsupported Razorpay Route method',async()=>{
  const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.settlePharmacy('order-1',{method:'BANK_TRANSFER'},{user:{sub:'admin-1'}})).rejects.toThrow('bank transfer reference');
  await expect(controller.settlePharmacy('order-1',{method:'RAZORPAY_ROUTE',settlementReference:'trf_route_123'},{user:{sub:'admin-1'}})).rejects.toThrow('supported pharmacy payment method');
 });

 it('rejects duplicate settlement records for an already settled order',async()=>{
  const order={
   id:'order-1',
   publicId:'MG-001',
   assignedPharmacyId:'pharmacy-1',
   pharmacySettlementAmount:450,
   pharmacySettlementStatus:'SETTLED'
  };
  const tx:any={
   order:{findUnique:jest.fn().mockResolvedValue(order),update:jest.fn()},
   auditLog:{create:jest.fn()},
   pharmacyNotification:{create:jest.fn()}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.settlePharmacy('order-1',{settlementReference:'UTR-123'},{user:{sub:'admin-1'}})).rejects.toThrow('already been recorded');
  expect(tx.order.update).not.toHaveBeenCalled();
  expect(tx.auditLog.create).not.toHaveBeenCalled();
  expect(tx.pharmacyNotification.create).not.toHaveBeenCalled();
 });

 it('does not allow pharmacy settlement before delivery',async()=>{
  const order={
   id:'order-1',
   publicId:'MG-001',
   status:'READY',
   assignedPharmacyId:'pharmacy-1',
   pharmacySettlementAmount:450,
   paymentStatus:'PAID',
   pharmacySettlementStatus:'PENDING'
  };
  const tx:any={order:{findUnique:jest.fn().mockResolvedValue(order),update:jest.fn()}};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.settlePharmacy('order-1',{settlementReference:'UTR-123'},{user:{sub:'admin-1'}})).rejects.toThrow('after the order is delivered');
  expect(tx.order.update).not.toHaveBeenCalled();
 });
});

describe('admin password recovery',()=>{
 it('keeps email recovery responses generic when the account is missing or email delivery fails',async()=>{
  const db:any={user:{findFirst:jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({id:'admin-1'})}};
  const messaging:any={sendEmailOtp:jest.fn().mockRejectedValue(new Error('SMTP unavailable'))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,messaging);
  jest.spyOn((controller as any).logger,'error').mockImplementation(()=>undefined);

  const missingAccount=await controller.sendAdminPasswordReset({email:'unknown@example.test'});
  const deliveryFailure=await controller.sendAdminPasswordReset({email:'admin@example.test'});

  expect(missingAccount).toEqual(deliveryFailure);
  expect(messaging.sendEmailOtp).toHaveBeenCalledWith('admin@example.test','ADMIN_PASSWORD_RESET');
 });

 it('updates only an active admin password after consuming its email verification',async()=>{
  const tx:any={
   user:{findFirst:jest.fn().mockResolvedValue({id:'admin-1'}),update:jest.fn().mockResolvedValue({})},
   authSession:{updateMany:jest.fn().mockResolvedValue({count:1})},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const messaging:any={consumeEmailVerification:jest.fn().mockResolvedValue(undefined)};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,messaging);

  await expect(controller.completeAdminPasswordReset({
   email:' ADMIN@EXAMPLE.TEST ',
   verificationToken:'verified-reset-token',
   password:'Admin-recovery-123'
  })).resolves.toEqual({updated:true,message:'Admin password updated. Sign in with your new password.'});

  expect(tx.user.findFirst).toHaveBeenCalledWith({where:{email:'admin@example.test',role:'ADMIN',active:true},select:{id:true}});
  expect(messaging.consumeEmailVerification).toHaveBeenCalledWith('verified-reset-token','admin@example.test','ADMIN_PASSWORD_RESET',tx);
  const update = tx.user.update.mock.calls[0][0];
  expect(update.where).toEqual({id:'admin-1'});
  expect(update.data.passwordHash).not.toBe('Admin-recovery-123');
  expect(tx.authSession.updateMany).toHaveBeenCalledWith({where:{userId:'admin-1',revokedAt:null},data:{revokedAt:expect.any(Date)}});
  expect(tx.auditLog.create).toHaveBeenCalledWith({data:{actorId:'admin-1',action:'ADMIN_PASSWORD_RESET',resourceType:'User',resourceId:'admin-1'}});
 });
});

describe('delivery partner profile and availability',()=>{
 const profile={id:'partner-1',name:'Driver',phone:'+910000000000',addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',vehicleType:'CYCLE',profilePhotoKey:null,profilePhotoUpdatedAt:null,active:true,available:true,user:{email:'driver@example.test',active:true}};
 it('returns the signed-in partner profile and photo metadata without exposing sensitive identity details',async()=>{
  const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(profile)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.deliveryProfile({user:{deliveryPartnerId:'partner-1'}})).resolves.toEqual({
   id:'partner-1',name:'Driver',phone:'+910000000000',email:'driver@example.test',addressLine1:'1 Main Road',
   area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',vehicleType:'CYCLE',
   profilePhotoUrl:null,profilePhotoUpdatedAt:null,active:true,available:true
  });
  expect(db.deliveryPartner.findUnique).toHaveBeenCalledWith({where:{id:'partner-1'},select:{
   id:true,name:true,phone:true,addressLine1:true,area:true,city:true,state:true,postalCode:true,vehicleType:true,
   profilePhotoKey:true,profilePhotoUpdatedAt:true,active:true,available:true,user:{select:{email:true,active:true}}
  }  });
 });

 describe('delivery partner registration and profile updates',()=>{
  it('does not allow the generic signup contract to create incomplete delivery applications',async()=>{
   const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.signup({role:'DELIVERY'} as any,{ip:'127.0.0.1',headers:{}})).rejects.toThrow('complete delivery registration form');
  });
  it('allows an incomplete applicant to sign in only to continue registration',async()=>{
   const registration={role:'DELIVERY',status:'PENDING',name:'Driver Name',phone:'+919876543210',addressLine1:null,area:null,city:null,state:null,postalCode:null,identityDocumentType:null,identityDocumentRefEncrypted:null,panNumberEncrypted:null,drivingLicenseRefEncrypted:null,ageConfirmed:false,vehicleType:null};
   const user={id:'user-1',email:'driver@example.test',passwordHash:await bcrypt.hash('secret-password',4),role:'DELIVERY',active:false,pharmacyId:null,customerId:null,deliveryPartnerId:null,registration};
   const db:any={user:{findUnique:jest.fn().mockResolvedValue(user)},auditLog:{create:jest.fn().mockResolvedValue({})}};
   const jwt:any={signAsync:jest.fn().mockResolvedValue('registration-setup-token')};
   const controller=new AppController(db,jwt,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.login({email:'driver@example.test',password:'secret-password'} as any,{ip:'127.0.0.1',headers:{}})).resolves.toMatchObject({
    accessToken:'registration-setup-token',user:{registrationRequired:true,registration:{name:'Driver Name',phone:'+919876543210'}}
   });
   expect(jwt.signAsync).toHaveBeenCalledWith(expect.objectContaining({registrationSetup:true,role:'DELIVERY'}),{expiresIn:'8h'});
  });
  it('keeps a completed pending applicant in the restricted setup session until admin approval',async()=>{
   const registration={
    role:'DELIVERY',status:'PENDING',name:'Driver Name',phone:'+919876543210',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted-id',panNumberEncrypted:'encrypted-pan',
    drivingLicenseRefEncrypted:'encrypted-license',identityDocumentFileKey:'identity-key',panDocumentFileKey:'pan-key',
    drivingLicenseFileKey:'license-key',ageConfirmed:true,vehicleType:'E_BIKE'
   };
   const user={id:'user-1',email:'driver@example.test',passwordHash:await bcrypt.hash('secret-password',4),role:'DELIVERY',active:false,pharmacyId:null,customerId:null,deliveryPartnerId:null,registration};
   const db:any={user:{findUnique:jest.fn().mockResolvedValue(user)},auditLog:{create:jest.fn().mockResolvedValue({})}};
   const jwt:any={signAsync:jest.fn().mockResolvedValue('registration-setup-token')};
   const controller=new AppController(db,jwt,{} as any,{} as any,{} as any,{} as any);

   await expect(controller.login({email:'driver@example.test',password:'secret-password'} as any,{ip:'127.0.0.1',headers:{}})).resolves.toMatchObject({
    accessToken:'registration-setup-token',user:{registrationRequired:true}
   });
   expect(jwt.signAsync).toHaveBeenCalledWith(expect.objectContaining({registrationSetup:true,role:'DELIVERY'}),{expiresIn:'8h'});
  });
  it('requires a driving licence for E-bike and Two-wheeler application completion',async()=>{
   const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.completeDeliveryRegistration({
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'E_BIKE',panNumber:'ABCDE1234F',identityDocumentType:'AADHAAR',identityDocumentRef:'123456789012',
    ageConfirmed:true,emailVerificationToken:'verified-email-token-123456'
   } as any,{user:{sub:'user-1'}})).rejects.toThrow('A driving licence is required');
  });
  it('requires all three document uploads before delivery application submission',async()=>{
   const application={id:'application-1',userId:'user-1',role:'DELIVERY',status:'PENDING',phone:'+919876543210',identityDocumentFileKey:null,panDocumentFileKey:null,drivingLicenseFileKey:null};
   const db:any={registrationApplication:{findFirst:jest.fn().mockResolvedValue(application)}};
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.completeDeliveryRegistration({
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'TWO_WHEELER',panNumber:'ABCDE1234F',identityDocumentType:'AADHAAR',
    identityDocumentRef:'123456789012',drivingLicenseRef:'DL-12345678',ageConfirmed:true
   } as any,{user:{sub:'user-1'}})).rejects.toThrow('Upload your identity document, PAN card, and driving licence');
  });
  it('rejects Cycle as a newly completed delivery vehicle',async()=>{
   const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.completeDeliveryRegistration({
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'CYCLE',panNumber:'ABCDE1234F',identityDocumentType:'AADHAAR',identityDocumentRef:'123456789012',
    drivingLicenseRef:'DL-12345678',ageConfirmed:true
   } as any,{user:{sub:'user-1'}})).rejects.toThrow('Cycle is no longer an available delivery vehicle.');
  });
  it('records the admin and timestamp when a pending licence is manually verified',async()=>{
   const application={id:'application-1',role:'DELIVERY',status:'PENDING',vehicleType:'TWO_WHEELER',drivingLicenseRefEncrypted:'encrypted-license'};
   const db:any={
    registrationApplication:{findUnique:jest.fn().mockResolvedValue(application),updateMany:jest.fn().mockResolvedValue({count:1})},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const onboarding:any={decrypt:jest.fn().mockReturnValue('DL-12345678')};
   const controller=new AppController(db,{} as any,{} as any,{} as any,onboarding,{} as any);
   await expect(controller.verifyRegistrationLicense('application-1',{user:{sub:'admin-1'}})).resolves.toMatchObject({verified:true});
   expect(db.registrationApplication.updateMany).toHaveBeenCalledWith({
    where:{id:'application-1',status:'PENDING',role:'DELIVERY'},
    data:expect.objectContaining({drivingLicenseVerifiedBy:'admin-1',drivingLicenseVerifiedAt:expect.any(Date)})
   });
   expect(db.auditLog.create).toHaveBeenCalledWith({data:expect.objectContaining({actorId:'admin-1',action:'DELIVERY_LICENSE_VERIFY'})});
  });
  it('verifies all three uploaded registration documents before approval',async()=>{
   const application={
    id:'application-1',role:'DELIVERY',status:'PENDING',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted-id',panNumberEncrypted:'encrypted-pan',
    drivingLicenseRefEncrypted:'encrypted-license',vehicleType:'TWO_WHEELER',ageConfirmed:true,
    identityDocumentFileKey:'identity-file-key',panDocumentFileKey:'pan-file-key',drivingLicenseFileKey:'license-file-key'
   };
   const storage:any={read:jest.fn().mockResolvedValue(Buffer.from('%PDF-1.4\\n%%EOF'))};
   const db:any={
    registrationApplication:{findUnique:jest.fn().mockResolvedValue(application),updateMany:jest.fn().mockResolvedValue({count:1})},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const controller=new AppController(db,{} as any,{} as any,storage,{} as any,{} as any);
   await expect(controller.verifyRegistrationDocuments('application-1',{user:{sub:'admin-1'}})).resolves.toMatchObject({verified:true});
   expect(storage.read).toHaveBeenCalledTimes(3);
   expect(db.registrationApplication.updateMany).toHaveBeenCalledWith({
    where:{id:'application-1',status:'PENDING',role:'DELIVERY',documentsVerifiedAt:null,identityDocumentFileKey:'identity-file-key',panDocumentFileKey:'pan-file-key',drivingLicenseFileKey:'license-file-key'},
    data:expect.objectContaining({documentsVerifiedBy:'admin-1',drivingLicenseVerifiedBy:'admin-1'})
   });
  });
  it('stores uploaded documents against only the signed-in applicant and resets prior review state',async()=>{
   const application={id:'application-1',identityDocumentFileKey:'old-key'};
   const tx:any={
    registrationApplication:{updateMany:jest.fn().mockResolvedValue({count:1})},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const db:any={
    registrationApplication:{findFirst:jest.fn().mockResolvedValue(application)},
    $transaction:jest.fn((callback:any)=>callback(tx))
   };
   const storage:any={write:jest.fn().mockResolvedValue(undefined),remove:jest.fn().mockResolvedValue(undefined)};
   const controller=new AppController(db,{} as any,{} as any,storage,{} as any,{} as any);
   await expect(controller.uploadRegistrationDocument('identity',{
    buffer:Buffer.from([0xff,0xd8,0xff]),originalname:'identity.jpg',mimetype:'image/jpeg',size:3
   } as any,{user:{sub:'user-1'}})).resolves.toMatchObject({uploaded:true,documentType:'identity'});
   expect(storage.write).toHaveBeenCalledWith(expect.stringMatching(/^[a-f0-9]{32}$/),Buffer.from([0xff,0xd8,0xff]));
   expect(tx.registrationApplication.updateMany).toHaveBeenCalledWith(expect.objectContaining({
    where:{id:'application-1',userId:'user-1',status:'PENDING',documentsVerifiedAt:null,identityDocumentFileKey:'old-key'},
    data:expect.objectContaining({identityDocumentFileKey:expect.stringMatching(/^[a-f0-9]{32}$/),documentsVerifiedAt:null,drivingLicenseVerifiedAt:null})
   }));
   expect(storage.remove).toHaveBeenCalledWith('old-key');
  });
  it('rejects local-only email domains before attempting OTP delivery',async()=>{
   const messaging={sendEmailOtp:jest.fn()};
   const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,messaging as any);
   await expect(controller.sendRegistrationOtp({email:'delivery@medigo.local'} as any)).rejects.toThrow('cannot receive verification messages');
   expect(messaging.sendEmailOtp).not.toHaveBeenCalled();
  });
  it('rejects self-registration when the phone is already on a pending delivery application',async()=>{
   const db:any={
    user:{findUnique:jest.fn().mockResolvedValue(null)},
    deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)},
    registrationApplication:{findFirst:jest.fn().mockResolvedValue({id:'existing-application'})}
   };
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.registerDeliveryPartner({
    email:'new-driver@example.test',password:'secure-pass-123',name:'Driver Name',phone:'9876543210',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'TWO_WHEELER',panNumber:'ABCDE1234F',identityDocumentType:'AADHAAR',identityDocumentRef:'123456789012',
    drivingLicenseRef:'DL-12345678',ageConfirmed:true,emailVerificationToken:'verified-email-token-123456'
   } as any)).rejects.toThrow('already awaiting approval');
   expect(db.registrationApplication.findFirst).toHaveBeenCalledWith({where:{role:'DELIVERY',status:'PENDING',phone:'+919876543210'},select:{id:true}});
  });
  it('creates a personal-details draft before collecting delivery details',async()=>{
   const tx:any={
    user:{create:jest.fn().mockResolvedValue({id:'user-1'})},
    registrationApplication:{create:jest.fn().mockResolvedValue({id:'application-1'})},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const db:any={
    user:{findUnique:jest.fn().mockResolvedValue(null)},
    deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)},
    registrationApplication:{findFirst:jest.fn().mockResolvedValue(null)},
    $transaction:jest.fn((callback:any)=>callback(tx))
   };
   const messaging:any={consumeEmailVerification:jest.fn().mockResolvedValue(undefined)};
   const onboarding:any={encrypt:jest.fn((value:string)=>`encrypted:${value}`)};
   const controller=new AppController(db,{} as any,{} as any,{} as any,onboarding,messaging);
   const result=await controller.registerDeliveryPartner({
    email:'driver@example.test',password:'secure-pass-123',name:'Driver Name',phone:'9876543210',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'TWO_WHEELER',panNumber:'abcde1234f',identityDocumentType:'AADHAAR',
    identityDocumentRef:'123456789012',drivingLicenseRef:'DL-12345678',ageConfirmed:true,
    emailVerificationToken:'verified-email-token-123456'
   } as any);
   expect(result).toMatchObject({registered:true});
   expect(db.user.findUnique).toHaveBeenCalledWith({where:{email:'driver@example.test'},select:{id:true}});
   expect(messaging.consumeEmailVerification).toHaveBeenCalledWith('verified-email-token-123456','driver@example.test','PUBLIC_REGISTRATION',tx);
   expect(tx.registrationApplication.create).toHaveBeenCalledWith({data:expect.objectContaining({
    userId:'user-1',role:'DELIVERY',name:'Driver Name',phone:'+919876543210'
   })});
   expect(tx.registrationApplication.create.mock.calls[0][0].data).not.toHaveProperty('addressLine1');
   expect(tx.user.create.mock.calls[0][0].data).toMatchObject({email:'driver@example.test',role:'DELIVERY',active:false});
  });
  it('completes the signed-in applicant details and encrypts identity data',async()=>{
   const application={id:'application-1',userId:'user-1',role:'DELIVERY',status:'PENDING',phone:null,addressLine1:null,area:null,city:null,state:null,postalCode:null,identityDocumentType:null,identityDocumentRefEncrypted:null,panNumberEncrypted:null,drivingLicenseRefEncrypted:null,identityDocumentFileKey:'identity-file-key',panDocumentFileKey:'pan-file-key',drivingLicenseFileKey:'license-file-key',ageConfirmed:false,vehicleType:null};
   const tx:any={
    registrationApplication:{updateMany:jest.fn().mockResolvedValue({count:1})},
    auditLog:{create:jest.fn().mockResolvedValue({})},
    user:{findMany:jest.fn().mockResolvedValue([{id:'admin-1'}])},
    adminNotification:{createMany:jest.fn().mockResolvedValue({count:1})}
   };
   const db:any={
    registrationApplication:{findFirst:jest.fn().mockResolvedValueOnce(application).mockResolvedValueOnce(null)},
    deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)},
    $transaction:jest.fn((callback:any)=>callback(tx))
   };
   const messaging:any={};
   const onboarding:any={encrypt:jest.fn((value:string)=>`encrypted:${value}`)};
   const controller=new AppController(db,{} as any,{} as any,{} as any,onboarding,messaging);
   await expect(controller.completeDeliveryRegistration({
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
     phone:'9876543210',vehicleType:'TWO_WHEELER',panNumber:'abcde1234f',identityDocumentType:'AADHAAR',
    identityDocumentRef:'123456789012',drivingLicenseRef:'DL-12345678',ageConfirmed:true
   } as any,{user:{sub:'user-1'}})).resolves.toMatchObject({pendingApproval:true});
   expect(tx.registrationApplication.updateMany).toHaveBeenCalledWith({where:{id:'application-1',userId:'user-1',status:'PENDING'},data:expect.objectContaining({
    phone:'+919876543210',addressLine1:'1 Main Road',postalCode:'600001',vehicleType:'TWO_WHEELER',
    identityDocumentRefEncrypted:'encrypted:123456789012',panNumberEncrypted:'encrypted:ABCDE1234F',
    drivingLicenseRefEncrypted:'encrypted:DL-12345678',ageConfirmed:true
   })});
   expect(tx.adminNotification.createMany).toHaveBeenCalledWith({data:[expect.objectContaining({
    recipientId:'admin-1',type:'DELIVERY_REGISTRATION_SUBMITTED',resourceType:'RegistrationApplication',resourceId:'application-1'
   })]});
  });
  it('prevents admins from creating a profile for an already-pending delivery application',async()=>{
   const db:any={
    deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)},
    registrationApplication:{findFirst:jest.fn().mockResolvedValue({id:'application-1'})}
   };
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.createPartner({
    name:'Driver Name',phone:'9876543210',contactEmail:'driver@example.test',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    identityDocumentType:'AADHAAR',identityDocumentRef:'123456789012',panNumber:'ABCDE1234F',
    ageConfirmed:true,vehicleType:'TWO_WHEELER',drivingLicenseRef:'DL-12345678',drivingLicenseVerified:true,emailVerificationToken:'verified-email-token-123456'
   } as any,{user:{sub:'admin-1'}})).rejects.toThrow('pending delivery application');
   expect(db.registrationApplication.findFirst).toHaveBeenCalledWith({where:{
    role:'DELIVERY',status:'PENDING',
    OR:[{phone:'+919876543210'},{user:{is:{email:'driver@example.test'}}}]
   },select:{id:true}});
  });
  it('moves the complete pending application into the partner profile when approved',async()=>{
   const application={
    id:'application-1',userId:'user-1',role:'DELIVERY',name:'Driver Name',phone:'+919876543210',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'TWO_WHEELER',identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted:id',
    panNumberEncrypted:'encrypted:pan',drivingLicenseRefEncrypted:'encrypted:licence',
    identityDocumentFileKey:'identity-file-key',panDocumentFileKey:'pan-file-key',drivingLicenseFileKey:'license-file-key',
    ageConfirmed:true,status:'PENDING',
    drivingLicenseVerifiedAt:new Date('2026-01-01T00:00:00.000Z'),drivingLicenseVerifiedBy:'admin-1',
    documentsVerifiedAt:new Date('2026-01-01T00:00:00.000Z'),documentsVerifiedBy:'admin-1',
    user:{id:'user-1',email:'driver@example.test'}
   };
   const tx:any={
    registrationApplication:{updateMany:jest.fn().mockResolvedValue({count:1}),findUnique:jest.fn().mockResolvedValue(application)},
    deliveryPartner:{create:jest.fn().mockResolvedValue({id:'partner-1'})},
    deliveryPartnerNotification:{create:jest.fn().mockResolvedValue({})},
    user:{update:jest.fn().mockResolvedValue({})},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const db:any={registrationApplication:{findUnique:jest.fn().mockResolvedValue(application)},$transaction:jest.fn((callback:any)=>callback(tx))};
   const messaging:any={sendRegistrationApproved:jest.fn().mockResolvedValue({sent:true})};
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,messaging);
   await controller.reviewRegistration('application-1','approve',{user:{sub:'admin-1'}});
   expect(tx.deliveryPartner.create).toHaveBeenCalledWith({data:{
    name:'Driver Name',phone:'+919876543210',contactEmail:'driver@example.test',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted:id',panNumberEncrypted:'encrypted:pan',
    drivingLicenseRefEncrypted:'encrypted:licence',
    identityDocumentFileKey:'identity-file-key',panDocumentFileKey:'pan-file-key',drivingLicenseFileKey:'license-file-key',
    ageConfirmed:true,vehicleType:'TWO_WHEELER',
    drivingLicenseVerifiedAt:application.drivingLicenseVerifiedAt,drivingLicenseVerifiedBy:'admin-1',
    documentsVerifiedAt:application.documentsVerifiedAt,documentsVerifiedBy:'admin-1'
   }});
   expect(tx.user.update).toHaveBeenCalledWith({where:{id:'user-1'},data:{deliveryPartnerId:'partner-1',active:true}});
   expect(tx.deliveryPartnerNotification.create).toHaveBeenCalledWith({data:{
    partnerId:'partner-1',type:'REGISTRATION_APPROVED',title:'Delivery partner verification approved',
    message:'Your delivery partner verification has been approved. Sign in again to access delivery features.',
    resourceType:'RegistrationApplication',resourceId:'application-1'
   }});
  });
  it('emails delivery applicants when their registration is rejected',async()=>{
   const application={id:'application-1',userId:'user-1',role:'DELIVERY',name:'Driver Name',status:'PENDING',user:{id:'user-1',email:'driver@example.test'}};
   const tx:any={
    registrationApplication:{updateMany:jest.fn().mockResolvedValue({count:1}),findUnique:jest.fn().mockResolvedValue({...application,status:'REJECTED'})},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const db:any={registrationApplication:{findUnique:jest.fn().mockResolvedValue(application)},$transaction:jest.fn((callback:any)=>callback(tx))};
   const messaging:any={sendRegistrationRejected:jest.fn().mockResolvedValue({email:'sent'})};
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,messaging);

   await expect(controller.reviewRegistration('application-1','reject',{user:{sub:'admin-1'}})).resolves.toMatchObject({
    status:'REJECTED',notificationDelivery:{email:'sent'}
   });
   expect(messaging.sendRegistrationRejected).toHaveBeenCalledWith({name:'Driver Name',email:'driver@example.test'});
  });
  it('blocks approval until a delivery licence has been verified',async()=>{
   const application={
    id:'application-1',userId:'user-1',role:'DELIVERY',name:'Driver Name',phone:'+919876543210',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'TWO_WHEELER',identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted:id',
    panNumberEncrypted:'encrypted:pan',drivingLicenseRefEncrypted:'encrypted:licence',
    identityDocumentFileKey:'identity-file-key',panDocumentFileKey:'pan-file-key',drivingLicenseFileKey:'license-file-key',
    ageConfirmed:true,status:'PENDING',drivingLicenseVerifiedAt:null,drivingLicenseVerifiedBy:null,documentsVerifiedAt:null,
    user:{id:'user-1',email:'driver@example.test'}
   };
   const tx:any={
    registrationApplication:{updateMany:jest.fn().mockResolvedValue({count:1})},
    deliveryPartner:{create:jest.fn()},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const db:any={registrationApplication:{findUnique:jest.fn().mockResolvedValue(application)},$transaction:jest.fn((callback:any)=>callback(tx))};
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.reviewRegistration('application-1','approve',{user:{sub:'admin-1'}})).rejects.toThrow('Review and verify the applicant’s identity, PAN, and driving-licence documents before approval.');
   expect(tx.deliveryPartner.create).not.toHaveBeenCalled();
  });
  it('updates only editable delivery profile fields and keeps email outside the update contract',async()=>{
   const current={id:'partner-1',phone:'+919876543210',drivingLicenseRefEncrypted:null,active:true};
   const saved={id:'partner-1',name:'Updated Driver',phone:'+919876543210',addressLine1:'1 Main Road',area:'Adyar',city:'Madurai',state:'Tamil Nadu',postalCode:'600001',vehicleType:'CYCLE',profilePhotoKey:null,profilePhotoUpdatedAt:null,active:true,available:false,user:{email:'driver@example.test',active:true}};
   const tx:any={deliveryPartner:{update:jest.fn().mockResolvedValue({})},auditLog:{create:jest.fn().mockResolvedValue({})}};
   const db:any={$transaction:jest.fn((callback:any)=>callback(tx)),deliveryPartner:{findUnique:jest.fn().mockResolvedValueOnce(current).mockResolvedValueOnce(saved)}};
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.updateDeliveryProfile({name:'Updated Driver',city:'Madurai'},{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toMatchObject({name:'Updated Driver',email:'driver@example.test'});
   expect(tx.deliveryPartner.update).toHaveBeenCalledWith({where:{id:'partner-1'},data:{name:'Updated Driver',city:'Madurai'}});
  });
  it('validates profile image bytes, replaces the stored image, and supports authenticated removal',async()=>{
   const storage:any={write:jest.fn().mockResolvedValue(undefined),read:jest.fn(),remove:jest.fn().mockResolvedValue(undefined)};
   const tx:any={deliveryPartner:{update:jest.fn().mockResolvedValue({id:'partner-1'})},auditLog:{create:jest.fn().mockResolvedValue({})}};
   const db:any={
    deliveryPartner:{findUnique:jest.fn().mockResolvedValue({profilePhotoKey:'old-photo-key',active:true})},
    $transaction:jest.fn((callback:any)=>callback(tx))
   };
   const controller=new AppController(db,{} as any,{} as any,storage,{} as any,{} as any);
   const uploaded=await controller.uploadDeliveryProfilePhoto({buffer:Buffer.from([0xff,0xd8,0xff,0x00]),mimetype:'image/jpeg',originalname:'driver.jpg',size:4},{user:{sub:'user-1',deliveryPartnerId:'partner-1'}});
   expect(uploaded).toMatchObject({id:'partner-1',profilePhotoUrl:'/delivery/profile/photo'});
   expect(storage.write).toHaveBeenCalledWith(expect.stringMatching(/^[a-f0-9]{32}$/),Buffer.from([0xff,0xd8,0xff,0x00]));
   expect(storage.remove).toHaveBeenCalledWith('old-photo-key');
   expect(tx.deliveryPartner.update).toHaveBeenCalledWith({where:{id:'partner-1'},data:{profilePhotoKey:expect.any(String),profilePhotoUpdatedAt:expect.any(Date)},select:{id:true}});
   db.deliveryPartner.findUnique.mockResolvedValue({profilePhotoKey:'saved-photo-key',active:true});
   await expect(controller.removeDeliveryProfilePhoto({user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({removed:true});
   expect(storage.remove).toHaveBeenLastCalledWith('saved-photo-key');
  });
  it('serves the same persisted profile-photo URL after a new authenticated profile read',async()=>{
   const photoDate=new Date('2026-10-24T06:00:00.000Z');
   const savedProfile={...profile,profilePhotoKey:'persisted-photo-key',profilePhotoUpdatedAt:photoDate};
   const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(savedProfile)}};
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.deliveryProfile({user:{deliveryPartnerId:'partner-1'}})).resolves.toMatchObject({
    profilePhotoUrl:'/delivery/profile/photo',profilePhotoUpdatedAt:photoDate
   });
  });
  it('submits a delivery support request and records the audit event',async()=>{
   const ticket={id:'ticket-1',partnerId:'partner-1',category:'VEHICLE_ISSUE',message:'My delivery bike needs service.'};
   const db:any={
    deliveryPartnerSupportTicket:{create:jest.fn().mockResolvedValue(ticket)},
    auditLog:{create:jest.fn().mockResolvedValue({})},
    user:{findMany:jest.fn().mockResolvedValue([{id:'admin-1'}])},
    adminNotification:{createMany:jest.fn().mockResolvedValue({count:1})}
   };
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.createDeliverySupportTicket(
    {category:'VEHICLE_ISSUE',message:' My delivery bike needs service. '},
    {user:{sub:'user-1',deliveryPartnerId:'partner-1'}}
   )).resolves.toEqual(ticket);
   expect(db.deliveryPartnerSupportTicket.create).toHaveBeenCalledWith({data:{
    partnerId:'partner-1',category:'VEHICLE_ISSUE',message:'My delivery bike needs service.',resourceType:null,resourceId:null
   }});
   expect(db.auditLog.create).toHaveBeenCalledWith({data:{
    actorId:'user-1',action:'DELIVERY_SUPPORT_CREATE',resourceType:'DeliveryPartnerSupportTicket',resourceId:'ticket-1'
   }});
   expect(db.adminNotification.createMany).toHaveBeenCalledWith({data:[expect.objectContaining({
    recipientId:'admin-1',type:'DELIVERY_SUPPORT_TICKET',resourceType:'DeliveryPartnerSupportTicket',resourceId:'ticket-1'
   })]});
  });
  it('stores valid support attachments with the ticket and returns safe attachment metadata',async()=>{
   const file={buffer:Buffer.from([0xff,0xd8,0xff,0x00]),mimetype:'image/jpeg',originalname:'issue/photo.jpg',size:4};
   const ticket={id:'ticket-2',partnerId:'partner-1',category:'DELIVERY_PROBLEM',message:'The package was damaged.'};
   const storage:any={write:jest.fn().mockResolvedValue(undefined),remove:jest.fn().mockResolvedValue(undefined)};
   const db:any={
    deliveryPartnerSupportTicket:{create:jest.fn().mockResolvedValue(ticket)},
    auditLog:{create:jest.fn().mockResolvedValue({})},
    user:{findMany:jest.fn().mockResolvedValue([{id:'admin-1'}])},
    adminNotification:{createMany:jest.fn().mockResolvedValue({count:1})}
   };
   const controller=new AppController(db,{} as any,{} as any,storage,{} as any,{} as any);
   const result=await controller.createDeliverySupportTicket(
    {category:'DELIVERY_PROBLEM',message:'The package was damaged.'},
    {user:{sub:'user-1',deliveryPartnerId:'partner-1'}},
    [file]
   );
   expect(storage.write).toHaveBeenCalledWith(expect.stringMatching(/^[a-f0-9]{32}$/),file.buffer);
   expect(db.deliveryPartnerSupportTicket.create).toHaveBeenCalledWith({data:expect.objectContaining({
    attachments:{create:[expect.objectContaining({fileName:'issue_photo.jpg',mimeType:'image/jpeg',size:4,storageKey:expect.stringMatching(/^[a-f0-9]{32}$/)})]}
   })});
   expect(result).toMatchObject({attachments:[{fileName:'issue_photo.jpg',mimeType:'image/jpeg',size:4}]});
   expect(JSON.stringify(result)).not.toContain('storageKey');
  });
  it('rejects support attachments whose contents do not match an allowed file type',async()=>{
   const storage:any={write:jest.fn(),remove:jest.fn()};
   const controller=new AppController({} as any,{} as any,{} as any,storage,{} as any,{} as any);
   await expect(controller.createDeliverySupportTicket(
    {category:'DELIVERY_PROBLEM',message:'The package was damaged.'},
    {user:{sub:'user-1',deliveryPartnerId:'partner-1'}},
    [{buffer:Buffer.from('not a PDF'),mimetype:'application/pdf',originalname:'fake.pdf',size:10}]
   )).rejects.toThrow('An attachment does not contain a valid PDF, JPG, or PNG file.');
   expect(storage.write).not.toHaveBeenCalled();
  });
  it('only serves support attachments belonging to the signed-in delivery partner',async()=>{
   const attachment={storageKey:'a'.repeat(32),fileName:'damage.jpg',mimeType:'image/jpeg'};
   const storage:any={read:jest.fn().mockResolvedValue(Buffer.from([0xff,0xd8,0xff]))};
   const db:any={deliveryPartnerSupportAttachment:{findFirst:jest.fn().mockResolvedValue(attachment)}};
   const controller=new AppController(db,{} as any,{} as any,storage,{} as any,{} as any);
   await controller.downloadDeliverySupportAttachment('ticket-1','attachment-1',{user:{deliveryPartnerId:'partner-1'}});
   expect(db.deliveryPartnerSupportAttachment.findFirst).toHaveBeenCalledWith({
    where:{id:'attachment-1',ticketId:'ticket-1',ticket:{partnerId:'partner-1'}},
    select:{storageKey:true,fileName:true,mimeType:true}
   });
   expect(storage.read).toHaveBeenCalledWith(attachment.storageKey);
  });
 });
 it('rejects a missing or inactive partner profile',async()=>{
  const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.deliveryProfile({user:{deliveryPartnerId:'missing'}})).rejects.toThrow('Active delivery partner profile not found');
  await expect(controller.deliveryProfile({user:{}})).rejects.toThrow('Delivery partner profile not found');
 });
 it('updates availability only for the signed-in active partner and records an audit event',async()=>{
  const tx:any={$queryRaw:jest.fn().mockResolvedValue([{id:'partner-1'}]),deliveryPartner:{findUnique:jest.fn().mockResolvedValue({available:true}),updateMany:jest.fn().mockResolvedValue({count:1})},deliveryAssignment:{findFirst:jest.fn().mockResolvedValue(null)},auditLog:{create:jest.fn().mockResolvedValue({})}};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.updateDeliveryAvailability({available:false},{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({available:false});
  expect(tx.deliveryPartner.updateMany).toHaveBeenCalledWith({where:{id:'partner-1',active:true},data:{available:false}});
  expect(tx.auditLog.create).toHaveBeenCalledWith({data:{actorId:'user-1',action:'DELIVERY_OFFLINE',resourceType:'DeliveryPartner',resourceId:'partner-1'}});
 });
 it('accepts a dispatch offer for the signed-in partner',async()=>{
  const tx:any={
   $queryRaw:jest.fn().mockResolvedValue([]),
   order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',status:'READY',address:{area:'Adyar'},deliveryAssignments:[{id:'assignment-1',partnerId:'partner-1',active:true,status:'ASSIGNED'}]})},
   deliveryPartner:{findFirst:jest.fn().mockResolvedValue({id:'partner-1'})},
   deliveryAssignment:{findFirst:jest.fn().mockResolvedValue(null),updateMany:jest.fn().mockResolvedValue({count:1}),create:jest.fn()},
   deliveryPartnerNotification:{create:jest.fn().mockResolvedValue({})},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.acceptDelivery('order-1',{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({accepted:true});
  expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
  expect(tx.deliveryAssignment.updateMany).toHaveBeenCalledWith({
   where:{id:'assignment-1',partnerId:'partner-1',active:true,status:'ASSIGNED',order:{status:{in:['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER']}}},
   data:{status:'ACCEPTED'}
  });
  expect(tx.deliveryPartner.findFirst).toHaveBeenCalledWith({
   where:{id:'partner-1',active:true,available:true,user:{is:{active:true}}},
   select:{id:true}
  });
  expect(tx.auditLog.create).toHaveBeenCalledWith({data:{actorId:'user-1',action:'DELIVERY_ACCEPT',resourceType:'Order',resourceId:'order-1'}});
 });
 it('closes every competing offer when one partner accepts',async()=>{
  const tx:any={
   $queryRaw:jest.fn().mockResolvedValue([]),
   order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',publicId:'MG-001',status:'READY',address:{area:'Adyar'},deliveryAssignments:[
    {id:'offer-1',partnerId:'partner-1',active:true,status:'ASSIGNED'},
    {id:'offer-2',partnerId:'partner-2',active:true,status:'ASSIGNED'},
   ]})},
   deliveryPartner:{findFirst:jest.fn().mockResolvedValue({id:'partner-1'})},
   deliveryAssignment:{findFirst:jest.fn().mockResolvedValue(null),updateMany:jest.fn().mockResolvedValue({count:1})},
   deliveryPartnerNotification:{create:jest.fn().mockResolvedValue({})},
   auditLog:{create:jest.fn().mockResolvedValue({})},
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.acceptDelivery('order-1',{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({accepted:true});
  expect(tx.deliveryAssignment.updateMany).toHaveBeenNthCalledWith(1,{
   where:{id:'offer-1',partnerId:'partner-1',active:true,status:'ASSIGNED',order:{status:{in:['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER']}}},
   data:{status:'ACCEPTED'}
  });
  expect(tx.deliveryAssignment.updateMany).toHaveBeenNthCalledWith(2,{
   where:{id:'offer-2',active:true,status:'ASSIGNED'},data:{active:false,status:'TAKEN'}
  });
  expect(tx.deliveryPartnerNotification.create).toHaveBeenCalledWith({data:expect.objectContaining({partnerId:'partner-2',type:'ASSIGNMENT_TAKEN'})});
 });
 it('does not let a partner accept an order before receiving its broadcast offer',async()=>{
  const tx:any={
   $queryRaw:jest.fn().mockResolvedValue([]),
   order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',status:'READY',address:{area:'Adyar'},deliveryAssignments:[]})},
   deliveryPartner:{findFirst:jest.fn().mockResolvedValue({id:'partner-1'})},
   deliveryAssignment:{findFirst:jest.fn().mockResolvedValue(null),create:jest.fn().mockResolvedValue({id:'assignment-1'})},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.acceptDelivery('order-1',{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).rejects.toThrow('offer is no longer available');
  expect(tx.deliveryAssignment.create).not.toHaveBeenCalled();
 });
 it('filters by multiple statuses selected by an admin status group',async()=>{
  const db:any={
   order:{findMany:jest.fn().mockResolvedValue([]),count:jest.fn().mockResolvedValue(0)},
   $transaction:jest.fn((queries:any[])=>Promise.all(queries))
  };
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await controller.listOrders(
   {user:{role:'ADMIN'}},'1','25','READY,READY_FOR_PICKUP,WAITING_FOR_DELIVERY_PARTNER,DELIVERY_ACCEPTED'
  );

  expect(db.order.findMany.mock.calls[0][0].where).toEqual({
   AND:[{status:{in:['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED']}}]
  });
 });
 it('hides pharmacy settlement details from customer order lists',async()=>{
  const order:any={
   id:'order-1',customerId:'customer-1',partnerDiscountPercent:20,partnerPrice:800,
   pharmacySettlementAmount:800,platformRevenue:300,handlingInstructions:'Internal',
   estimates:[{id:'estimate-1',retailTotal:1000,partnerTotal:800,items:[{partnerPrice:800,discountPercent:20}]}],
   deliveryAssignments:[{id:'offer-1',status:'ASSIGNED'},{id:'accepted-1',status:'ACCEPTED'}]
  };
  const db:any={
   order:{findMany:jest.fn().mockResolvedValue([order]),count:jest.fn().mockResolvedValue(1)},
   $transaction:jest.fn((queries:any[])=>Promise.all(queries))
  };
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  const result=await controller.listOrders({user:{role:'CUSTOMER',customerId:'customer-1'}});

  expect(result.data[0].partnerDiscountPercent).toBeUndefined();
  expect(result.data[0].partnerPrice).toBeUndefined();
  expect(result.data[0].pharmacySettlementAmount).toBeUndefined();
  expect(result.data[0].platformRevenue).toBeUndefined();
  expect(result.data[0].estimates[0].partnerTotal).toBeUndefined();
  expect(result.data[0].estimates[0].items[0].partnerPrice).toBeUndefined();
  expect(result.data[0].estimates[0].items[0].discountPercent).toBeUndefined();
  expect(result.data[0].estimates[0].retailTotal).toBe(1000);
  expect(result.data[0].deliveryAssignments).toEqual([{id:'accepted-1',status:'ACCEPTED'}]);
 });

 it('shows only assigned orders and unclaimed ready orders to a delivery partner',async()=>{
  const availableOrder={
   id:'order-1',publicId:'MG-001',status:'READY',createdAt:new Date(),
   customer:{name:'Customer',phone:'+910000000000'},deliveryAssignments:[]
  };
  const db:any={
   deliveryPartner:{findUnique:jest.fn().mockResolvedValue({area:'Adyar'})},
   order:{
    findMany:jest.fn().mockResolvedValue([availableOrder]),
    count:jest.fn().mockResolvedValue(1)
   },
   $transaction:jest.fn((queries:any[])=>Promise.all(queries))
  };
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  const result=await controller.listOrders(
   {user:{role:'DELIVERY',deliveryPartnerId:'partner-1'}},'1','100',undefined,'MG-001'
  );
  const where=db.order.findMany.mock.calls[0][0].where;
  expect(where.AND).toEqual(expect.arrayContaining([
   {OR:[
    {deliveryAssignments:{some:{partnerId:'partner-1',active:true}}},
    {AND:[
     {status:{in:['DELIVERED','FAILED_DELIVERY']}},
     {deliveryAssignments:{some:{partnerId:'partner-1',status:{in:['ACCEPTED','ARRIVED_AT_PHARMACY','PICKED_UP','DELIVERED']}}}}
    ]},
    {status:{in:['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER']},deliveryAssignments:{none:{active:true,status:'ACCEPTED'}}}
   ]},
   {OR:[
    {publicId:{contains:'MG-001',mode:'insensitive'}},
    {customer:{name:{contains:'MG-001',mode:'insensitive'}}}
   ]}
  ]));
  expect(result.data[0].customer).toEqual({name:'Customer'});
 });
 it('does not allow another partner to claim an active offer',async()=>{
  const tx:any={
   $queryRaw:jest.fn().mockResolvedValue([]),
   order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',status:'READY',address:{area:'Adyar'},deliveryAssignments:[{partnerId:'partner-2',status:'ASSIGNED'}]})},
   deliveryPartner:{findFirst:jest.fn().mockResolvedValue({id:'partner-1'})},
   deliveryAssignment:{findFirst:jest.fn().mockResolvedValue(null),create:jest.fn()},
   auditLog:{create:jest.fn()}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.acceptDelivery('order-1',{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).rejects.toThrow('no longer available');
  expect(tx.deliveryAssignment.create).not.toHaveBeenCalled();
  expect(tx.auditLog.create).not.toHaveBeenCalled();
 });
 it('does not let a partner accept an unassigned order while offline',async()=>{
  const tx:any={
   $queryRaw:jest.fn().mockResolvedValue([]),
   order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',status:'READY',address:{area:'Adyar'},deliveryAssignments:[]})},
   deliveryPartner:{findFirst:jest.fn().mockResolvedValue(null)},
   deliveryAssignment:{findFirst:jest.fn(),create:jest.fn()},
   auditLog:{create:jest.fn()}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.acceptDelivery('order-1',{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).rejects.toThrow('active, online');
  expect(tx.deliveryAssignment.create).not.toHaveBeenCalled();
 });
 it('rejects repeated acceptance after another partner has already accepted',async()=>{
  const tx:any={
   $queryRaw:jest.fn().mockResolvedValue([]),
   order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',status:'READY',address:{area:'Adyar'},deliveryAssignments:[{partnerId:'partner-1',status:'ACCEPTED'}]})},
   deliveryPartner:{findFirst:jest.fn().mockResolvedValue({id:'partner-1'})},
   deliveryAssignment:{findFirst:jest.fn().mockResolvedValue(null),updateMany:jest.fn(),create:jest.fn()},
   auditLog:{create:jest.fn()}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.acceptDelivery('order-1',{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).rejects.toThrow('already accepted');
  expect(tx.deliveryAssignment.create).not.toHaveBeenCalled();
  expect(tx.auditLog.create).not.toHaveBeenCalled();
 });
 it('requires a reason when a delivery partner reports a failed attempt',async()=>{
  const order={id:'order-1',status:'IN_DELIVERY',customerId:'customer-1',pharmacyAssignments:[],deliveryAssignments:[{partnerId:'partner-1',active:true}]};
  const tx:any={order:{findUnique:jest.fn().mockResolvedValue(order)}};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.setStatus('order-1',{status:'FAILED_DELIVERY'} as any,{user:{role:'DELIVERY',sub:'user-1',deliveryPartnerId:'partner-1'}})).rejects.toThrow('Select a reason');
 });
 it('increments persisted failed OTP attempts without completing the order',async()=>{
  const verification={orderId:'order-1',expiresAt:new Date(Date.now()+60_000),verifiedAt:null,attempts:0,salt:'salt',codeHash:'0'.repeat(64)};
  const tx:any={order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',publicId:'MG-1',status:'IN_DELIVERY',customerId:'customer-1',pharmacyAssignments:[],deliveryAssignments:[{partnerId:'partner-1',active:true}]})},deliveryVerification:{findUnique:jest.fn().mockResolvedValue(verification),update:jest.fn().mockResolvedValue({})}};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.setStatus('order-1',{status:'DELIVERED',verificationCode:'123456'} as any,{user:{role:'DELIVERY',sub:'user-1',deliveryPartnerId:'partner-1'}})).rejects.toThrow('code is incorrect');
  expect(tx.deliveryVerification.update).toHaveBeenCalledWith({where:{orderId:'order-1'},data:{attempts:{increment:1}}});
 });
 it('completes delivery only after the current backend OTP is verified',async()=>{
  const code='654321',salt='salt';
  const verification={orderId:'order-1',expiresAt:new Date(Date.now()+60_000),verifiedAt:null,attempts:0,salt,codeHash:createHash('sha256').update(`order-1:${salt}:${code}`).digest('hex')};
  const tx:any={
   order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',publicId:'MG-1',status:'IN_DELIVERY',customerId:null,pharmacyAssignments:[],deliveryAssignments:[{id:'assignment-1',partnerId:'partner-1',active:true}]}),updateMany:jest.fn().mockResolvedValue({count:1}),findUniqueOrThrow:jest.fn().mockResolvedValue({id:'order-1',status:'DELIVERED'})},
   deliveryVerification:{findUnique:jest.fn().mockResolvedValue(verification),update:jest.fn().mockResolvedValue({})},
   deliveryAttempt:{count:jest.fn().mockResolvedValue(0),create:jest.fn().mockResolvedValue({})},
   orderStatusHistory:{create:jest.fn().mockResolvedValue({})},auditLog:{create:jest.fn().mockResolvedValue({})},user:{findMany:jest.fn().mockResolvedValue([])}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.setStatus('order-1',{status:'DELIVERED',verificationCode:code} as any,{user:{role:'DELIVERY',sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({id:'order-1',status:'DELIVERED'});
  expect(tx.deliveryVerification.update).toHaveBeenCalledWith({where:{orderId:'order-1'},data:{verifiedAt:expect.any(Date)}});
  expect(tx.deliveryAttempt.create).toHaveBeenCalledWith({data:{orderId:'order-1',assignmentId:'assignment-1',attemptNumber:1,actorId:'user-1',outcome:'DELIVERED',reason:null,notes:null}});
 });
});

describe('delivery partner notifications',()=>{
 it('returns only the signed-in partner notifications and unread count',async()=>{
  const db:any={deliveryPartnerNotification:{findMany:jest.fn().mockResolvedValue([{id:'notification-1'}]),count:jest.fn().mockResolvedValue(1)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.deliveryNotifications({user:{deliveryPartnerId:'partner-1'}})).resolves.toEqual({data:[{id:'notification-1'}],unreadCount:1});
  expect(db.deliveryPartnerNotification.findMany).toHaveBeenCalledWith({where:{partnerId:'partner-1'},orderBy:{createdAt:'desc'},take:50});
  expect(db.deliveryPartnerNotification.count).toHaveBeenCalledWith({where:{partnerId:'partner-1',readAt:null}});
 });
 it('marks read only for the assigned partner',async()=>{
  const db:any={deliveryPartnerNotification:{updateMany:jest.fn().mockResolvedValue({count:1})}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.markDeliveryNotificationRead('notification-1',{user:{deliveryPartnerId:'partner-2'}})).resolves.toEqual({updated:true});
  expect(db.deliveryPartnerNotification.updateMany).toHaveBeenCalledWith({where:{id:'notification-1',partnerId:'partner-2',readAt:null},data:{readAt:expect.any(Date)}});
 });
 it('clears only the selected notification belonging to the signed-in partner',async()=>{
  const db:any={deliveryPartnerNotification:{deleteMany:jest.fn().mockResolvedValue({count:1})}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.clearDeliveryNotification('notification-1',{user:{deliveryPartnerId:'partner-2'}})).resolves.toEqual({deleted:true});
  expect(db.deliveryPartnerNotification.deleteMany).toHaveBeenCalledWith({where:{id:'notification-1',partnerId:'partner-2'}});
 });
 it('clears all notifications belonging to the signed-in partner',async()=>{
  const db:any={deliveryPartnerNotification:{deleteMany:jest.fn().mockResolvedValue({count:3})}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.clearAllDeliveryNotifications({user:{deliveryPartnerId:'partner-2'}})).resolves.toEqual({deleted:3});
  expect(db.deliveryPartnerNotification.deleteMany).toHaveBeenCalledWith({where:{partnerId:'partner-2'}});
 });
});

describe('special handling safeguards and handover', () => {
  it('requires package integrity confirmation at pharmacy handover', async () => {
    const order = { id: 'order-1', status: 'READY', requiresTemperatureControl: false, deliveryAssignments: [{ partnerId: 'partner-1', active: true }] };
    const tx: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.confirmPharmacyHandover('order-1', { packageIntegrityConfirmed: false }, { user: { deliveryPartnerId: 'partner-1' } })).rejects.toThrow('Package integrity check must be confirmed');
  });

  it('rejects temperature recording if order is not temperature-controlled', async () => {
    const order = { id: 'order-1', status: 'READY', requiresTemperatureControl: false, deliveryAssignments: [{ partnerId: 'partner-1', active: true }] };
    const tx: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.confirmPharmacyHandover('order-1', { packageIntegrityConfirmed: true, temperature: 4.5 }, { user: { deliveryPartnerId: 'partner-1' } })).rejects.toThrow('Temperature recording is only permitted for orders explicitly marked as temperature-controlled');
  });

  it('records package integrity and temperature for temperature-controlled order', async () => {
    const order = { id: 'order-1', status: 'READY', requiresTemperatureControl: true, deliveryAssignments: [{ partnerId: 'partner-1', active: true }] };
    const tx: any = {
      order: { findUnique: jest.fn().mockResolvedValue(order), update: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'order-1', status: 'IN_DELIVERY' }) },
      deliveryAssignment: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.confirmPharmacyHandover('order-1', { packageIntegrityConfirmed: true, temperature: 4.5 }, { user: { sub: 'u-1', deliveryPartnerId: 'partner-1' } })).resolves.toEqual({ id: 'order-1', status: 'IN_DELIVERY' });
    expect(tx.deliveryAssignment.updateMany).toHaveBeenCalledWith({
      where: { orderId: 'order-1', partnerId: 'partner-1', active: true, status: { in: ['ARRIVED_AT_PHARMACY', 'ACCEPTED'] } },
      data: { status: 'PICKED_UP', packageIntegrityConfirmed: true, handoverTemperature: expect.any(Object) }
    });
  });

  it('sanitizes customer data and hides items/prescriptions for delivery role in getOrder', async () => {
    const order = {
      id: 'order-1',
      publicId: 'MG-001',
      status: 'READY',
      customerId: 'c-1',
      customer: { id: 'c-1', name: 'John Doe', phone: '+919876543210', internalNotes: 'secret' },
      items: [{ id: 'i-1', description: 'Amoxicillin' }],
      files: [{ id: 'f-1', originalName: 'rx.pdf' }],
      estimates: [{ id: 'e-1' }],
      handlingInstructions: 'Keep dry',
      deliveryAssignments: [{ partnerId: 'p-1', active: true }],
      pharmacyAssignments: [{ pharmacyId: 'pharm-1', active: true }]
    };
    const db: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result: any = await controller.getOrder('order-1', { user: { role: 'DELIVERY', deliveryPartnerId: 'p-1' } });
    expect(result.items).toBeUndefined();
    expect(result.files).toBeUndefined();
    expect(result.estimates).toBeUndefined();
    expect(result.customer).toEqual({ name: 'John Doe', phone: '+919876543210' });
    expect(result.handlingInstructions).toBe('Keep dry');
  });

  it('hides pharmacy handling instructions from customer in getOrder', async () => {
    const order = {
      id: 'order-1',
      publicId: 'MG-001',
      status: 'READY',
      customerId: 'c-1',
      customer: { id: 'c-1', name: 'John Doe', phone: '+919876543210' },
      items: [{ id: 'i-1' }],
      files: [],
      retailPrice: 1000,
      partnerDiscountPercent: 20,
      partnerPrice: 800,
      pharmacySettlementAmount: 800,
      platformRevenue: 300,
      estimates: [{
        id: 'e-1',
        retailTotal: 1000,
        partnerTotal: 800,
        items: [{ retailPrice: 1000, partnerPrice: 800, discountPercent: 20 }],
      }],
      handlingInstructions: 'Internal pharmacy instruction for driver',
      deliveryAssignments: [],
      pharmacyAssignments: []
    };
    const db: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result: any = await controller.getOrder('order-1', { user: { role: 'CUSTOMER', customerId: 'c-1' } });
    expect(result.handlingInstructions).toBeUndefined();
    expect(result.partnerDiscountPercent).toBeUndefined();
    expect(result.partnerPrice).toBeUndefined();
    expect(result.pharmacySettlementAmount).toBeUndefined();
    expect(result.platformRevenue).toBeUndefined();
    expect(result.estimates[0].partnerTotal).toBeUndefined();
    expect(result.estimates[0].items[0].partnerPrice).toBeUndefined();
    expect(result.estimates[0].items[0].discountPercent).toBeUndefined();
    expect(result.estimates[0].retailTotal).toBe(1000);
  });

  it('does not expose an automatic delivery offer as an assigned partner to the customer', async () => {
    const order = {
      id: 'order-1', publicId: 'MG-001', status: 'READY', customerId: 'c-1',
      customer: { id: 'c-1', name: 'John Doe', phone: '+919876543210' },
      items: [], files: [], estimates: [], deliveryAssignments: [
        { id: 'offer-1', partnerId: 'p-1', status: 'ASSIGNED', active: true, partner: { id: 'p-1', name: 'Offer Partner', phone: '+910000000000' } },
        { id: 'accepted-1', partnerId: 'p-2', status: 'ACCEPTED', active: true, partner: { id: 'p-2', name: 'Accepted Partner', phone: '+911111111111' } },
      ], pharmacyAssignments: [],
    };
    const db: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result: any = await controller.getOrder('order-1', { user: { role: 'CUSTOMER', customerId: 'c-1' } });
    expect(result.deliveryAssignments).toEqual([order.deliveryAssignments[1]]);
  });
});

describe('admin payouts and earnings disputes', () => {
  it('summarizes paid, in-progress, and due delivery settlements', async () => {
    const db: any = {
      deliveryPayout: {
        aggregate: jest.fn()
          .mockResolvedValueOnce({ _sum: { amount: 180 }, _count: { _all: 3 } })
          .mockResolvedValueOnce({ _sum: { amount: 60 }, _count: { _all: 1 } })
      },
      deliveryEarning: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 40 }, _count: { _all: 2 } }),
        groupBy: jest.fn().mockResolvedValue([{ partnerId: 'p-1' }])
      }
    };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(controller.getAdminPayoutSummary()).resolves.toEqual({
      paid: { amount: 180, count: 3 },
      inProgress: { amount: 60, count: 1 },
      due: { amount: 40, count: 2, partners: 1 }
    });
  });

  it('creates a pending payout for unsettled earnings and updates earnings to PROCESSING', async () => {
    const earnings = [
      { id: 'earn-1', amount: 45.0, currency: 'INR', status: 'PENDING_MANUAL_SETTLEMENT' },
      { id: 'earn-2', amount: 45.0, currency: 'INR', status: 'PENDING_MANUAL_SETTLEMENT' }
    ];
    const tx: any = {
      deliveryPartner: { findUnique: jest.fn().mockResolvedValue({ id: 'p-1', name: 'Rider' }) },
      deliveryEarning: { findMany: jest.fn().mockResolvedValue(earnings), updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      deliveryPayout: { create: jest.fn().mockResolvedValue({ id: 'payout-1', payoutReference: 'PAY-1', amount: 90.0, status: 'PENDING' }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      deliveryPartnerNotification: { create: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const payout = await controller.createAdminPayout({ partnerId: 'p-1' }, { user: { sub: 'admin-1' } });
    expect(payout.id).toBe('payout-1');
    expect(tx.deliveryEarning.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['earn-1', 'earn-2'] } },
      data: { payoutId: 'payout-1', status: 'PROCESSING' }
    });
  });

  it('requires a settlement reference when marking a payout paid', async () => {
    const tx: any = {
      deliveryPayout: { findUnique: jest.fn().mockResolvedValue({ id: 'payout-1', status: 'PROCESSING', partnerId: 'p-1', amount: 90 }) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.settlePayout('payout-1', { settlementReference: '' }, { user: { sub: 'admin-1' } })).rejects.toThrow('settlement reference');
  });

  it('marks payout paid and settles earnings when valid settlement reference is provided', async () => {
    const payoutRecord = { id: 'payout-1', payoutReference: 'PAY-1', status: 'PROCESSING', partnerId: 'p-1', amount: 90 };
    const tx: any = {
      deliveryPayout: { findUnique: jest.fn().mockResolvedValue(payoutRecord), update: jest.fn().mockResolvedValue({ ...payoutRecord, status: 'PAID', settlementReference: 'UTR12345678' }) },
      deliveryEarning: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      deliveryPartnerNotification: { create: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result = await controller.settlePayout('payout-1', { settlementReference: 'UTR12345678' }, { user: { sub: 'admin-1' } });
    expect(result.status).toBe('PAID');
    expect(tx.deliveryEarning.updateMany).toHaveBeenCalledWith({
      where: { payoutId: 'payout-1' },
      data: { status: 'SETTLED', settledAt: expect.any(Date) }
    });
  });

  it('records cash payouts without requiring a transfer reference', async () => {
    const payoutRecord = { id: 'payout-1', payoutReference: 'PAY-1', status: 'PROCESSING', partnerId: 'p-1', amount: 90 };
    const tx: any = {
      deliveryPayout: {
        findUnique: jest.fn().mockResolvedValue(payoutRecord),
        update: jest.fn().mockResolvedValue({ ...payoutRecord, status: 'PAID', method: 'CASH', settlementReference: null })
      },
      deliveryEarning: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      deliveryPartnerNotification: { create: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(controller.settlePayout('payout-1', { method: 'CASH' }, { user: { sub: 'admin-1' } }))
      .resolves.toMatchObject({ status: 'PAID', method: 'CASH', settlementReference: null });
    expect(tx.deliveryPayout.update).toHaveBeenCalledWith({
      where: { id: 'payout-1' },
      data: expect.objectContaining({ status: 'PAID', method: 'CASH', settlementReference: null, paidAt: expect.any(Date) })
    });
    expect(tx.deliveryPartnerNotification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ message: expect.stringContaining('in cash') })
    });
  });

  it('allows a delivery partner to create an earnings dispute', async () => {
    const tx: any = {
      deliveryEarning: { findFirst: jest.fn().mockResolvedValue({ id: 'earn-1', partnerId: 'p-1' }), update: jest.fn().mockResolvedValue({}) },
      deliveryEarningsDispute: { create: jest.fn().mockResolvedValue({ id: 'disp-1', reason: 'INCORRECT_AMOUNT', status: 'OPEN' }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      user: { findMany: jest.fn().mockResolvedValue([]) },
      adminNotification: { createMany: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result = await controller.createPartnerDispute({ earningId: 'earn-1', reason: 'INCORRECT_AMOUNT', description: 'Order credit was missing bonus' }, { user: { sub: 'u-1', deliveryPartnerId: 'p-1' } });
    expect(result.id).toBe('disp-1');
    expect(tx.deliveryEarning.update).toHaveBeenCalledWith({ where: { id: 'earn-1' }, data: { status: 'DISPUTED' } });
  });
});

describe('delivery partner earnings dashboard', () => {
  it('returns partner-scoped credits with safe pharmacy and delivery-charge details', async () => {
    const earning = {
      id: 'earn-1',
      orderId: 'order-1',
      amount: 40,
      currency: 'INR',
      status: 'PENDING_MANUAL_SETTLEMENT',
      note: null,
      payoutId: null,
      createdAt: new Date(),
      settledAt: null,
      order: {
        id: 'order-1',
        publicId: 'MG-45FBA56C',
        deliveryCharge: 40,
        assignedPharmacy: { name: 'Central Pharmacy', area: 'Adyar', city: 'Chennai' },
      },
      payout: null,
    };
    const db: any = {
      deliveryEarning: { findMany: jest.fn().mockResolvedValue([earning]) },
      deliveryPayout: { findMany: jest.fn().mockResolvedValue([]) },
      deliveryEarningsDispute: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const result = await controller.deliveryEarnings({ user: { deliveryPartnerId: 'partner-1' } });

    expect(result.pendingSettlement).toBe(40);
    expect(result.records[0]).toMatchObject({
      orderReference: 'MG-45FBA56C',
      orderDetails: { pickupPharmacy: 'Central Pharmacy, Adyar, Chennai', deliveryCharge: 40 },
    });
    expect(db.deliveryEarning.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { partnerId: 'partner-1' },
    }));
  });
});


describe('service area availability', () => {
  it('creates a service area with the form-provided active value', async () => {
    const area = { id: 'area-1', name: 'Adyar', city: 'Chennai', locality: 'Adyar', postalCode: '600020', active: true };
    const tx: any = {
      serviceArea: {
        create: jest.fn().mockResolvedValue(area),
        findUniqueOrThrow: jest.fn().mockResolvedValue(area),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const db: any = { $transaction: jest.fn((callback: any) => callback(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await controller.createAdminServiceArea({
      name: 'Adyar',
      city: 'Chennai',
      locality: 'Adyar',
      postalCode: '600020',
      active: true,
    }, { user: { role: 'ADMIN', sub: 'admin-1' } });

    expect(tx.serviceArea.create).toHaveBeenCalledWith({
      data: { name: 'Adyar', city: 'Chennai', locality: 'Adyar', postalCode: '600020', active: true },
    });
  });

  it('reports the active service types and eligible providers for a covered address', async () => {
    const area = {
      id: 'area-1',
      name: 'Adyar',
      city: 'Chennai',
      locality: 'Adyar',
      postalCode: '600020',
      pharmacies: [{ pharmacyId: 'pharm-1' }],
      deliveryPartners: [{ deliveryPartnerId: 'delivery-1' }],
    };
    const db: any = { serviceArea: { findMany: jest.fn().mockResolvedValue([area]) } };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(controller.serviceAreaAvailability('600020')).resolves.toEqual({
      serviceable: true,
      area: { id: 'area-1', name: 'Adyar', city: 'Chennai', locality: 'Adyar', postalCode: '600020' },
      services: { medicine: true, delivery: true },
      providers: { pharmacies: 1, deliveryPartners: 1 },
    });
    expect(db.serviceArea.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { active: true, postalCode: '600020' },
    }));
  });

});

describe('admin nearby PIN-code coverage', () => {
  const locations: PostalCodeLocation[] = [
    { postalCode: '600001', locality: 'North', city: 'Chennai', state: 'Tamil Nadu', latitude: 13, longitude: 80 },
    { postalCode: '600002', locality: 'Central', city: 'Chennai', state: 'Tamil Nadu', latitude: 13.05, longitude: 80 },
    { postalCode: '600003', locality: 'South', city: 'Chennai', state: 'Tamil Nadu', latitude: 13.08, longitude: 80 },
    { postalCode: '600004', locality: 'Far', city: 'Chennai', state: 'Tamil Nadu', latitude: 13.12, longitude: 80 },
  ];

  function makeController(db: any) {
    return new AppController(
      db, {} as any, {} as any, {} as any, {} as any, {} as any,
      undefined, undefined, undefined, new PostalCodeNearbyService(locations)
    );
  }

  it('returns selected PIN service areas as one zone and keeps legacy areas editable', async () => {
    const db: any = {
      serviceZone: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'zone-1',
          name: 'Dindigul Zone',
          anchorPostalCode: '624002',
          active: true,
          serviceAreas: [{ id: 'area-1', postalCode: '624002', active: true }, { id: 'area-2', postalCode: '624003', active: true }],
        }]),
      },
      serviceArea: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'legacy-area', name: 'Old area', postalCode: '600001', active: true,
        }]),
      },
    };

    const zones = await makeController(db).adminServiceZones();

    expect(zones).toEqual([
      expect.objectContaining({ id: 'zone-1', name: 'Dindigul Zone', postalCodes: ['624002', '624003'], isLegacy: false }),
      expect.objectContaining({ id: 'legacy-area', name: 'Old area', postalCodes: ['600001'], isLegacy: true }),
    ]);
  });

  it('marks already configured PINs in the nearby suggestions', async () => {
    const db: any = {
      serviceArea: { findMany: jest.fn().mockResolvedValue([{ postalCode: '600002' }]) },
    };

    const result = await makeController(db).nearbyAdminServiceAreaPostalCodes('600001');

    expect(result.radiusKm).toBe(10);
    expect(result.data).toEqual(expect.arrayContaining([
      expect.objectContaining({ postalCode: '600001', isOrigin: true, distanceKm: 0 }),
      expect.objectContaining({ postalCode: '600002', alreadyConfigured: true }),
      expect.objectContaining({ postalCode: '600003', alreadyConfigured: false }),
    ]));
  });

  it('rejects selected PINs outside the 10 km suggestions before creating coverage', async () => {
    const db: any = {
      serviceArea: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(),
    };

    await expect(makeController(db).extendAdminServiceAreas({
      zoneName: 'North Zone',
      originPostalCode: '600001',
      postalCodes: ['600004'],
      pharmacyIds: ['pharmacy-1'],
      deliveryPartnerIds: ['partner-1'],
    }, { user: { sub: 'admin-1' } })).rejects.toThrow('Every selected PIN code must be within 10 km');
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('creates selected nearby PIN service areas with provider assignments and audit entries', async () => {
    const tx: any = {
      serviceZone: { create: jest.fn().mockResolvedValue({ id: 'zone-1', name: 'North Zone', anchorPostalCode: '600001', active: true }) },
      serviceArea: { create: jest.fn(async ({ data }) => ({ id: `area-${data.postalCode}`, ...data })) },
      pharmacy: { count: jest.fn().mockResolvedValue(1) },
      deliveryPartner: { count: jest.fn().mockResolvedValue(1) },
      pharmacyServiceArea: { deleteMany: jest.fn(), createMany: jest.fn() },
      deliveryPartnerServiceArea: { deleteMany: jest.fn(), createMany: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const db: any = {
      serviceArea: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn((callback: (transaction: any) => Promise<unknown>) => callback(tx)),
    };

    const created = await makeController(db).extendAdminServiceAreas({
      zoneName: 'North Zone',
      originPostalCode: '600001',
      postalCodes: ['600001', '600002'],
      pharmacyIds: ['pharmacy-1'],
      deliveryPartnerIds: ['partner-1'],
    }, { user: { sub: 'admin-1' } });

    expect(created).toEqual({
      id: 'zone-1',
      name: 'North Zone',
      anchorPostalCode: '600001',
      active: true,
      postalCodes: ['600001', '600002'],
      serviceAreas: [
        expect.objectContaining({ postalCode: '600001', locality: 'North', city: 'Chennai', zoneId: 'zone-1' }),
        expect.objectContaining({ postalCode: '600002', locality: 'Central', city: 'Chennai', zoneId: 'zone-1' }),
      ],
    });
    expect(tx.pharmacyServiceArea.createMany).toHaveBeenNthCalledWith(1, { data: [{ serviceAreaId: 'area-600001', pharmacyId: 'pharmacy-1' }] });
    expect(tx.deliveryPartnerServiceArea.createMany).toHaveBeenNthCalledWith(2, { data: [{ serviceAreaId: 'area-600002', deliveryPartnerId: 'partner-1' }] });
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'SERVICE_ZONE_CREATE', resourceId: 'zone-1' }),
    }));
  });

  it('updates PIN membership and provider assignments together for one service zone', async () => {
    const tx: any = {
      serviceZone: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'zone-1', name: 'Old zone', anchorPostalCode: '600001', active: true,
          serviceAreas: [{ id: 'area-600001', postalCode: '600001' }, { id: 'area-600002', postalCode: '600002' }],
        }),
        update: jest.fn().mockResolvedValue({ id: 'zone-1', name: 'North Zone', anchorPostalCode: '600001', active: true }),
      },
      serviceArea: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn(),
        create: jest.fn(async ({ data }) => ({ id: `area-${data.postalCode}`, ...data })),
      },
      pharmacy: { count: jest.fn().mockResolvedValue(1) },
      deliveryPartner: { count: jest.fn().mockResolvedValue(1) },
      pharmacyServiceArea: { deleteMany: jest.fn(), createMany: jest.fn() },
      deliveryPartnerServiceArea: { deleteMany: jest.fn(), createMany: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const db: any = {
      $transaction: jest.fn((callback: (transaction: any) => Promise<unknown>) => callback(tx)),
    };

    const updated = await makeController(db).updateAdminServiceZone('zone-1', {
      name: 'North Zone',
      active: true,
      postalCodes: ['600001', '600003'],
      pharmacyIds: ['pharmacy-1'],
      deliveryPartnerIds: ['partner-1'],
    }, { user: { sub: 'admin-1' } });

    expect(updated).toEqual(expect.objectContaining({ id: 'zone-1', name: 'North Zone', postalCodes: ['600001', '600003'] }));
    expect(tx.serviceArea.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['area-600002'] } },
      data: { active: false },
    });
    expect(tx.serviceArea.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ postalCode: '600003', zoneId: 'zone-1', active: true }),
    }));
    expect(tx.deliveryPartnerServiceArea.createMany).toHaveBeenCalledTimes(2);
  });

  it('deletes a service zone and its PIN coverage with an audit entry', async () => {
    const tx: any = {
      serviceZone: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'zone-1', name: 'North Zone', anchorPostalCode: '600001',
          serviceAreas: [{ postalCode: '600001' }, { postalCode: '600002' }],
        }),
        delete: jest.fn(),
      },
      serviceArea: {
        deleteMany: jest.fn(),
        findUnique: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    const db: any = {
      $transaction: jest.fn((callback: (transaction: any) => Promise<unknown>) => callback(tx)),
    };

    const deleted = await makeController(db).deleteAdminServiceZone('zone-1', { user: { sub: 'admin-1' } });

    expect(deleted).toEqual({ id: 'zone-1', deleted: true, postalCodes: ['600001', '600002'] });
    expect(tx.serviceArea.deleteMany).toHaveBeenCalledWith({ where: { zoneId: 'zone-1' } });
    expect(tx.serviceZone.delete).toHaveBeenCalledWith({ where: { id: 'zone-1' } });
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'SERVICE_ZONE_DELETE', resourceId: 'zone-1' }),
    }));
  });

  it('deletes a legacy standalone service area through the zone endpoint', async () => {
    const tx: any = {
      serviceZone: { findUnique: jest.fn().mockResolvedValue(null) },
      serviceArea: {
        findUnique: jest.fn().mockResolvedValue({ id: 'area-1', name: 'Old area', postalCode: '600001' }),
        delete: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    const db: any = {
      $transaction: jest.fn((callback: (transaction: any) => Promise<unknown>) => callback(tx)),
    };

    const deleted = await makeController(db).deleteAdminServiceZone('area-1', { user: { sub: 'admin-1' } });

    expect(deleted).toEqual({ id: 'area-1', deleted: true, postalCodes: ['600001'] });
    expect(tx.serviceArea.delete).toHaveBeenCalledWith({ where: { id: 'area-1' } });
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'SERVICE_AREA_DELETE', resourceId: 'area-1' }),
    }));
  });
});

describe('prescription upload and validation workflow', () => {
  const validPdfBuffer = Buffer.from('%PDF-1.4 test prescription %%EOF');
  const validPdfFile = {
    buffer: validPdfBuffer,
    originalname: 'rx.pdf',
    mimetype: 'application/pdf',
    size: validPdfBuffer.length
  };

  it('rejects prescription upload when prescription issue date is missing', async () => {
    const controller = new AppController({} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(
      controller.createCustomerOrder(
        { items: JSON.stringify([{ medicineId: 'med-1', quantity: 10 }]), pharmacyId: 'pharm-1', phone: '9840166542' },
        validPdfFile,
        { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } }
      )
    ).rejects.toThrow('Prescription issue date is required');
  });

  it('rejects prescription upload when prescription is older than 3 months with exact error message', async () => {
    const controller = new AppController({} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    const expiredDate = new Date();
    expiredDate.setMonth(expiredDate.getMonth() - 4);
    await expect(
      controller.createCustomerOrder(
        {
          items: JSON.stringify([{ medicineId: 'med-1', quantity: 10 }]),
          pharmacyId: 'pharm-1',
          phone: '9840166542',
          prescriptionIssueDate: expiredDate.toISOString().slice(0, 10)
        },
        validPdfFile,
        { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } }
      )
    ).rejects.toThrow('This prescription has expired. Prescriptions older than 3 months cannot be uploaded. Please upload a valid prescription.');
  });

  it('rejects prescription upload when issue date is in the future', async () => {
    const controller = new AppController({} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 10);
    await expect(
      controller.createCustomerOrder(
        {
          items: JSON.stringify([{ medicineId: 'med-1', quantity: 10 }]),
          pharmacyId: 'pharm-1',
          phone: '9840166542',
          prescriptionIssueDate: futureDate.toISOString().slice(0, 10)
        },
        validPdfFile,
        { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } }
      )
    ).rejects.toThrow('Prescription issue date cannot be in the future.');
  });

  it('accepts valid prescription within 3 months and sets unconfirmed flag and status when indicated', async () => {
    const issueDateStr = new Date().toISOString().slice(0, 10);
    let createdOrderData: any;
    const tx: any = {
      customer: {
        findUnique: jest.fn().mockResolvedValue({ id: 'cust-1' }),
        update: jest.fn().mockResolvedValue({ id: 'cust-1', phone: '9840166542' })
      },
      address: { create: jest.fn().mockResolvedValue({ id: 'addr-1' }) },
      order: {
        create: jest.fn().mockImplementation((args: any) => {
          createdOrderData = args.data;
          return { id: 'order-1', publicId: 'MG-TEST', ...args.data };
        })
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customerNotification: { create: jest.fn().mockResolvedValue({}) },
      user: { findMany: jest.fn().mockResolvedValue([]) },
      serviceArea: { findMany: jest.fn().mockResolvedValue([{ id: 'area-1', pharmacies: [{ pharmacyId: 'pharm-1' }], deliveryPartners: [] }]) },
      pharmacyNotification: { createMany: jest.fn() },
      adminNotification: { createMany: jest.fn().mockResolvedValue({}) }
    };
    const db: any = {
      pharmacy: { findFirst: jest.fn().mockResolvedValue({ id: 'pharm-1', active: true }) },
      medicine: { findMany: jest.fn().mockResolvedValue([{ id: 'med-1', name: 'Dolo', strength: '650mg', dosageForm: 'Tablet', active: true }]) },
      $transaction: jest.fn((cb: any) => cb(tx))
    };
    const storage: any = { write: jest.fn().mockResolvedValue(undefined), remove: jest.fn().mockResolvedValue(undefined) };
    const controller = new AppController(db, {} as any, {} as any, storage, {} as any, {} as any);

    const order = await controller.createCustomerOrder(
      {
        items: JSON.stringify([{ medicineId: 'med-1', quantity: 5, prescribedQuantity: 10 }]),
        pharmacyId: 'pharm-1',
        phone: '9840166542',
        area: 'Adyar',
        city: 'Chennai',
        postalCode: '600020',
        prescriptionIssueDate: issueDateStr,
        isIssueDateUnconfirmed: 'true'
      },
      validPdfFile,
      { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } }
    );

    expect(createdOrderData.status).toBe('NEEDS_DETAILS');
    expect(createdOrderData.issueDateUnconfirmed).toBe(true);
    expect(createdOrderData.prescriptionVerificationStatus).toBe('VERIFICATION_REQUIRED');
    expect(createdOrderData.items.create[0]).toEqual({
      description: 'Dolo 650mg - Tablet',
      quantity: 5,
      prescribedQuantity: 10
    });
  });

  it('allows pharmacy to reject ordinary papers / invalid prescription with reason', async () => {
    let updatedData: any;
    const tx: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          publicId: 'MG-1234',
          status: 'REVIEWING',
          pharmacyAssignments: [{ pharmacyId: 'pharm-1', active: true }],
          deliveryAssignments: []
        }),
        update: jest.fn().mockImplementation((args: any) => {
          updatedData = args.data;
          return { id: 'order-1', ...args.data };
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'order-1', publicId: 'MG-1234', status: 'UNAVAILABLE' })
      },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      user: { findMany: jest.fn().mockResolvedValue([]) },
      adminNotification: { createMany: jest.fn().mockResolvedValue({}) },
      customerNotification: { create: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await controller.setStatus(
      'order-1',
      { status: 'UNAVAILABLE' as any, rejectionReason: 'Ordinary handwritten paper / non-medical note' },
      { user: { role: 'PHARMACY', sub: 'pharm-user-1', pharmacyId: 'pharm-1' } }
    );

    expect(updatedData).toMatchObject({
      prescriptionVerificationStatus: 'REJECTED',
      rejectionReason: 'Ordinary handwritten paper / non-medical note'
    });
  });

  it('prevents checkout and payment for rejected prescriptions', async () => {
    const tx: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          customerId: 'cust-1',
          status: 'APPROVED',
          prescriptionVerificationStatus: 'REJECTED',
          estimates: [{ id: 'est-1', total: 100 }]
        })
      }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(
      controller.checkoutOrder(
        'order-1',
        { paymentMethod: 'ONLINE' },
        { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } }
      )
    ).rejects.toThrow('This prescription was rejected and cannot proceed to payment');
  });

  it('prevents checkout and payment for unverified prescriptions', async () => {
    const tx: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          customerId: 'cust-1',
          status: 'APPROVED',
          prescriptionVerificationStatus: 'VERIFICATION_REQUIRED',
          estimates: [{ id: 'est-1', total: 100 }]
        })
      }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(
      controller.checkoutOrder(
        'order-1',
        { paymentMethod: 'ONLINE' },
        { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } }
      )
    ).rejects.toThrow('This prescription requires verification and cannot proceed to payment');
  });

  describe('Direct pharmacy routing and legacy admin assignments', () => {
    it('initializes prescription request with assignedPharmacyId=null, status=PRESCRIPTION_SUBMITTED, and broadcasts to eligible pharmacies', async () => {
      let createdOrderPayload: any;
      const notificationsCreated: any[] = [];
      const tx: any = {
        order: {
          create: jest.fn().mockImplementation((args: any) => {
            createdOrderPayload = args.data;
            return {
              id: 'order-rx-1',
              publicId: 'REQ-2026-001',
              status: args.data.status,
              assignedPharmacyId: args.data.assignedPharmacyId,
              preferredPharmacy: args.data.preferredPharmacy,
              customerId: 'cust-1',
              addressId: 'addr-1',
            };
          }),
        },
        customer: {
          findUnique: jest.fn().mockResolvedValue(null),
          update: jest.fn().mockResolvedValue({ id: 'cust-1', phone: '+919876543210' }),
          findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'cust-1', phone: '+919876543210' }),
        },
        address: {
          create: jest.fn().mockResolvedValue({ id: 'addr-1' }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        serviceArea: { findMany: jest.fn().mockResolvedValue([{ id: 'area-1', pharmacies: [{ pharmacyId: 'pharm-1' }], deliveryPartners: [] }]) },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
        customerNotification: { create: jest.fn().mockResolvedValue({}) },
        file: { create: jest.fn().mockResolvedValue({ id: 'file-1' }) },
        orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
        user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }]) },
        adminNotification: {
          createMany: jest.fn().mockImplementation((args: any) => {
            notificationsCreated.push(...args.data);
            return { count: args.data.length };
          }),
        },
        pharmacyNotification: { createMany: jest.fn() },
      };
      const db: any = {
        $transaction: jest.fn((cb: any) => cb(tx)),
      };
      const storage: any = {
        write: jest.fn().mockResolvedValue('key-1'),
        remove: jest.fn().mockResolvedValue(undefined),
        save: jest.fn().mockResolvedValue({ filename: 'rx.pdf', mimeType: 'application/pdf', size: 36 }),
      };
      const controller = new AppController(db, {} as any, {} as any, storage, {} as any, {} as any);

      const mockFile: any = {
        originalname: 'doctor-prescription.pdf',
        buffer: Buffer.from('%PDF-1.4 prescription document %%EOF'),
        mimetype: 'application/pdf',
        size: 36,
      };

      const res = await controller.createCustomerOrder(
        {
          phone: '+919876543210',
          line1: '12, North Beach Rd',
          area: 'Adyar',
          city: 'Chennai',
          postalCode: '600020',
          preferredPharmacy: 'Apollo Care',
          pharmacyId: 'apollo-pharmacy-attempted-bypass',
          prescriptionIssueDate: '2026-10-15',
        } as any,
        mockFile,
        { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } }
      );

      // Verify unassigned routing
      expect(createdOrderPayload.assignedPharmacyId).toBeNull();
      expect(createdOrderPayload.status).toBe('PRESCRIPTION_SUBMITTED');
      expect(createdOrderPayload.preferredPharmacy).toBe('Apollo Care');
      expect(res.status).toBe('PRESCRIPTION_SUBMITTED');

      expect(createdOrderPayload.pharmacyRouting).toBe('ANY');
      expect(tx.adminNotification.createMany).not.toHaveBeenCalled();
      expect(tx.pharmacyNotification.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ pharmacyId: 'pharm-1', type: 'PRESCRIPTION_OFFER' })]
      });
    });

    it('returns a conflict without assigning or notifying when another pharmacy wins', async () => {
      const tx = {
        serviceArea: { findMany: jest.fn().mockResolvedValue([{ postalCode: '600020' }]) },
        order: {
          findUnique: jest.fn().mockResolvedValue({ status: 'PRESCRIPTION_SUBMITTED', assignedPharmacyId: null }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        pharmacyAssignment: { create: jest.fn() },
        customerNotification: { create: jest.fn() },
      };
      const db: any = { $transaction: (callback: any) => callback(tx) };
      const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
      await expect(controller.claimPrescription('rx', {
        user: { role: 'PHARMACY', sub: 'staff', pharmacyId: 'shop' }
      })).rejects.toMatchObject({ status: 409 });
      expect(tx.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ id: 'rx', AND: expect.arrayContaining([
          expect.objectContaining({ assignedPharmacyId: null, pharmacyAssignments: { none: { pharmacyId: 'shop' } } })
        ]) })
      }));
      expect(tx.pharmacyAssignment.create).not.toHaveBeenCalled();
      expect(tx.customerNotification.create).not.toHaveBeenCalled();
    });

    it('requires admin role to assign pharmacy partner and notifies selected pharmacy', async () => {
      const order = {
        id: 'order-rx-1',
        publicId: 'REQ-2026-001',
        status: 'PRESCRIPTION_SUBMITTED',
        assignedPharmacyId: null,
        address: { city: 'Chennai', area: 'Adyar', postalCode: '600020' },
      };
      const tx: any = {
        order: {
          findUnique: jest.fn().mockResolvedValue(order),
          update: jest.fn().mockImplementation((args: any) => ({ ...order, ...args.data })),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: jest.fn().mockResolvedValue({ ...order, status: 'PHARMACY_ASSIGNED', assignedPharmacyId: 'pharm-1' }),
        },
        pharmacy: {
          findUnique: jest.fn().mockResolvedValue({ id: 'pharm-1', name: 'MedPlus Adyar', active: true }),
        },
        pharmacyAssignment: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          create: jest.fn().mockResolvedValue({ id: 'pa-1' }),
        },
        serviceArea: { findMany: jest.fn().mockResolvedValue([{ pharmacies: [{ pharmacyId: 'pharm-1' }], deliveryPartners: [] }]) },
        orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
        user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }]) },
        adminNotification: { create: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({ count: 1 }) },
        pharmacyNotification: { create: jest.fn().mockResolvedValue({}) },
      };
      const db: any = {
        order: { findUnique: jest.fn().mockResolvedValue(order) },
        pharmacy: {
          findFirst: jest.fn().mockResolvedValue({ id: 'pharm-1', name: 'MedPlus Adyar', active: true }),
        },
        $transaction: jest.fn((cb: any) => cb(tx)),
      };
      const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

      // Non-admin attempt must be rejected
      await expect(
        controller.assignPharmacy(
          'order-rx-1',
          { pharmacyId: 'pharm-1' },
          { user: { role: 'PHARMACY', sub: 'u-pharm', pharmacyId: 'pharm-1' } }
        )
      ).rejects.toThrow();

      // Admin assignment succeeds
      const result = await controller.assignPharmacy(
        'order-rx-1',
        { pharmacyId: 'pharm-1' },
        { user: { role: 'ADMIN', sub: 'u-admin' } }
      );

      expect(tx.pharmacyAssignment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ orderId: 'order-rx-1', pharmacyId: 'pharm-1' }),
        })
      );
      expect(tx.pharmacyNotification.create).toHaveBeenCalled();
      expect(result.assignedPharmacyId).toBe('pharm-1');
    });

    it.each(['PHARMACY_ASSIGNED', 'NEW'])('prices a quotation from %s with fixed fees and ignores the client discount', async (initialStatus) => {
      const order = {
        id: 'order-rx-1',
        publicId: 'REQ-2026-001',
        status: initialStatus,
        customerId: 'cust-1',
        assignedPharmacyId: 'pharm-1',
        pharmacyAssignments: [{ pharmacyId: 'pharm-1', active: true }],
      };
      let updatedStatus: string | undefined;
      let updatedOrderData: Record<string, unknown> = {};
      const tx: any = {
        order: {
          findUnique: jest.fn().mockResolvedValue(order),
          update: jest.fn().mockImplementation((args: any) => {
            updatedStatus = args.data.status;
            updatedOrderData = { ...updatedOrderData, ...args.data };
            return { ...order, ...args.data };
          }),
          updateMany: jest.fn().mockImplementation((args: any) => {
            if (args.data.status) updatedStatus = args.data.status;
            return { count: 1 };
          }),
          findUniqueOrThrow: jest.fn().mockImplementation(() => ({
            ...order,
            ...updatedOrderData,
            status: updatedStatus || 'QUOTATION_RECEIVED',
          })),
        },
        estimate: {
          count: jest.fn().mockResolvedValue(0),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          create: jest.fn().mockImplementation((args: any) => ({ id: 'est-1', ...args.data })),
        },
        estimateItem: { createMany: jest.fn().mockResolvedValue({ count: 3 }) },
        orderItem: {
          deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
          createMany: jest.fn().mockResolvedValue({ count: 3 }),
        },
        orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
        user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }]) },
        adminNotification: { create: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({ count: 1 }) },
        customerNotification: { create: jest.fn() },
      };
      const db: any = {
        order: { findUnique: jest.fn().mockResolvedValue(order) },
        $transaction: jest.fn((cb: any) => cb(tx)),
      };
      const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

      const quotationDto = {
        subtotal: 0, // backend recalculates from items
        partnerDiscountPercent: 20,
        notes: 'All 3 medicines in stock',
        items: [
          { name: 'Paracetamol 500mg', quantity: 2, unitPrice: 50 },
          { name: 'Vitamin C Tablets', quantity: 1, unitPrice: 150 },
          { name: 'Cough Syrup 100ml', quantity: 1, unitPrice: 100 },
        ],
      };

      const res = await controller.pharmacyQuotation(
        'order-rx-1',
        quotationDto as any,
        { user: { role: 'PHARMACY', sub: 'u-pharm', pharmacyId: 'pharm-1' } }
      );

      expect(Number(res.order.retailPrice)).toBe(350);
      expect(Number(res.order.partnerDiscountPercent)).toBe(10);
      expect(Number(res.order.partnerPrice)).toBe(315);
      expect(Number(res.order.pharmacySettlementAmount)).toBe(315);
      expect(res.order.pharmacySettlementStatus).toBe('PENDING');
      expect(Number(res.estimate.total)).toBe(350);
      expect(Number(res.estimate.partnerTotal)).toBe(315);
      expect(Number(res.estimate.customerTotal)).toBe(420);
      expect(Number(res.order.finalTotal)).toBe(420);
      expect(Number(res.order.platformMargin)).toBe(30);
      expect(Number(res.order.deliveryCharge)).toBe(40);
      expect(Number(res.order.platformRevenue)).toBe(65);
      expect(updatedStatus).toBe('AWAITING_CUSTOMER_APPROVAL');
      expect(tx.adminNotification.createMany).not.toHaveBeenCalled();
      expect(tx.customerNotification.create).toHaveBeenCalledTimes(1);
    });

    it('enforces admin final pricing configuration and dispatches final quotation to customer', async () => {
      const order = {
        id: 'order-rx-1',
        publicId: 'REQ-2026-001',
        status: 'QUOTATION_RECEIVED',
        retailPrice: 500,
        partnerDiscountPercent: 20,
        partnerPrice: 450,
        pharmacySettlementAmount: 450,
        customerId: 'cust-1',
        estimates: [{
          id: 'est-1',
          retailTotal: 500,
          partnerTotal: 450,
          items: [{ quantity: 1, unitPrice: 500, retailPrice: 500, partnerPrice: 450 }],
        }],
      };
      let finalPayableSaved: any;
      let pricingSaved: any;
      const tx: any = {
        order: {
          findUnique: jest.fn().mockResolvedValue(order),
          update: jest.fn().mockImplementation((args: any) => {
            pricingSaved = args.data;
            finalPayableSaved = args.data.finalTotal;
            return { ...order, ...args.data };
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: jest.fn().mockResolvedValue({ ...order, status: 'AWAITING_CUSTOMER_APPROVAL' }),
        },
        estimate: { update: jest.fn().mockResolvedValue({}) },
        orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
        customerNotification: { create: jest.fn().mockResolvedValue({}) },
      };
      const db: any = {
        order: { findUnique: jest.fn().mockResolvedValue(order) },
        $transaction: jest.fn((cb: any) => cb(tx)),
      };
      const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

      // Non-admin attempt must be rejected
      await expect(
        controller.adminPricing(
          'order-rx-1',
          { platformMargin: 70, deliveryCharge: 40 },
          { user: { role: 'PHARMACY', sub: 'u-pharm' } }
        )
      ).rejects.toThrow();

      // Pharmacy retail ₹500 less ₹50 discount gives ₹450 settlement.
      // The platform margin is rounded to ₹37.35 before calculating totals.
      const res = await controller.adminPricing(
        'order-rx-1',
        { platformMargin: 37.349999999999994, deliveryCharge: 40 },
        { user: { role: 'ADMIN', sub: 'u-admin' } }
      );

      expect(res.status).toBe('AWAITING_CUSTOMER_APPROVAL');
      expect(Number(pricingSaved.platformMargin)).toBe(37.35);
      expect(Number(finalPayableSaved)).toBe(527.35);
      expect(Number(pricingSaved.customerMedicinePrice)).toBe(487.35);
      expect(Number(pricingSaved.pharmacySettlementAmount)).toBe(450);
      expect(Number(pricingSaved.platformRevenue)).toBe(37.35);
      expect(tx.customerNotification.create).toHaveBeenCalled();
    });

    it('handles customer rejection by updating status and notifying admin without dispensing medicines', async () => {
      const order = {
        id: 'order-rx-1',
        publicId: 'REQ-2026-001',
        status: 'AWAITING_CUSTOMER_APPROVAL',
        customerId: 'cust-1',
      };
      let statusAfterDecision: string | undefined;
      const tx: any = {
        order: {
          findUnique: jest.fn().mockResolvedValue(order),
          update: jest.fn().mockImplementation((args: any) => {
            statusAfterDecision = args.data.status;
            return { ...order, ...args.data };
          }),
          updateMany: jest.fn().mockImplementation((args: any) => {
            if (args.data.status) statusAfterDecision = args.data.status;
            return { count: 1 };
          }),
          findUniqueOrThrow: jest.fn().mockResolvedValue({ ...order, status: 'CUSTOMER_REJECTED' }),
        },
        orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
        user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }]) },
        adminNotification: { create: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      };
      const db: any = {
        order: { findUnique: jest.fn().mockResolvedValue(order) },
        $transaction: jest.fn((cb: any) => cb(tx)),
      };
      const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

      const res = await controller.customerQuotationDecision(
        'order-rx-1',
        { decision: 'REJECT' },
        { user: { role: 'CUSTOMER', sub: 'u-cust', customerId: 'cust-1' } }
      );

      expect(res.rejected).toBe(true);
      expect(res.status).toBe('CUSTOMER_REJECTED');
      expect(statusAfterDecision).toBe('CUSTOMER_REJECTED');
      expect(tx.adminNotification.createMany).toHaveBeenCalled();
    });

    it('sends an accepted quotation to the assigned pharmacy without dispatching delivery', async () => {
      const order = {
        id: 'order-rx-1',
        publicId: 'REQ-2026-001',
        status: 'AWAITING_CUSTOMER_APPROVAL',
        customerId: 'cust-1',
        assignedPharmacyId: 'pharm-1',
        pharmacyAssignments: [{ pharmacyId: 'pharm-1' }],
        estimates: [{ id: 'est-1' }],
      };
      const tx: any = {
        order: {
          findUnique: jest.fn().mockResolvedValue(order),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: jest.fn().mockResolvedValue({ ...order, status: 'CUSTOMER_APPROVED' }),
        },
        orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
        pharmacyNotification: { create: jest.fn().mockResolvedValue({}) },
        customerNotification: { create: jest.fn().mockResolvedValue({}) },
      };
      const db: any = { $transaction: jest.fn((callback: any) => callback(tx)) };
      const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

      const result = await controller.customerQuotationDecision(
        'order-rx-1',
        { decision: 'ACCEPT' },
        { user: { role: 'CUSTOMER', sub: 'u-cust', customerId: 'cust-1' } }
      );

      expect(result.status).toBe('CUSTOMER_APPROVED');
      expect(tx.pharmacyNotification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          pharmacyId: 'pharm-1',
          type: 'CUSTOMER_APPROVED_QUOTATION',
          resourceId: 'order-rx-1',
        }),
      });
    });
  });
});

describe('pharmacy 10-status workflow, counts, isolation, and dashboard', () => {
  it('classifies all 10 pharmacy workflow states accurately and keeps rejected separate from cancelled', () => {
    expect(classifyOrderToBucket({ status: 'PHARMACY_ASSIGNED' })).toBe('NEW_REQUESTS');
    expect(classifyOrderToBucket({ status: 'AWAITING_PHARMACY_QUOTATION' })).toBe('NEW_REQUESTS');
    expect(classifyOrderToBucket({ status: 'REVIEWING' })).toBe('REVIEWING');
    expect(classifyOrderToBucket({ status: 'NEEDS_DETAILS' })).toBe('VERIFICATION_REQUIRED');
    expect(classifyOrderToBucket({ status: 'REVIEWING', prescriptionVerificationStatus: 'VERIFICATION_REQUIRED' })).toBe('VERIFICATION_REQUIRED');
    expect(classifyOrderToBucket({ status: 'QUOTATION_RECEIVED' })).toBe('ESTIMATE_SENT');
    expect(classifyOrderToBucket({ status: 'AWAITING_CUSTOMER_APPROVAL' })).toBe('AWAITING_CUSTOMER_APPROVAL');
    expect(classifyOrderToBucket({ status: 'ESTIMATED' })).toBe('AWAITING_CUSTOMER_APPROVAL');
    expect(classifyOrderToBucket({ status: 'CUSTOMER_APPROVED', paymentStatus: null })).toBe('AWAITING_CUSTOMER_APPROVAL');
    expect(classifyOrderToBucket({ status: 'CUSTOMER_APPROVED', paymentStatus: 'PAID' })).toBe('PREPARING_MEDICINES');
    expect(classifyOrderToBucket({ status: 'PAYMENT_SUCCESSFUL', paymentStatus: 'PAID' })).toBe('PREPARING_MEDICINES');
    expect(classifyOrderToBucket({ status: 'PREPARING', paymentStatus: 'COD_PENDING' })).toBe('PREPARING_MEDICINES');
    expect(classifyOrderToBucket({ status: 'READY_FOR_PICKUP' })).toBe('READY_FOR_PICKUP');
    expect(classifyOrderToBucket({ status: 'WAITING_FOR_DELIVERY_PARTNER' })).toBe('READY_FOR_PICKUP');
    expect(classifyOrderToBucket({ status: 'DELIVERY_ACCEPTED' })).toBe('READY_FOR_PICKUP');
    expect(classifyOrderToBucket({ status: 'DELIVERED' })).toBe('COMPLETED');
    expect(classifyOrderToBucket({ status: 'PHARMACY_UNAVAILABLE' })).toBe('REJECTED_CANCELLED');
    expect(classifyOrderToBucket({ status: 'CANCELLED' })).toBe('REJECTED_CANCELLED');
    expect(classifyOrderToBucket({ status: 'CUSTOMER_REJECTED' })).toBe('REJECTED_CANCELLED');
    expect(classifyOrderToBucket({ status: 'REVIEWING', prescriptionVerificationStatus: 'REJECTED' })).toBe('REJECTED_CANCELLED');

    expect(isOrderRejected({ status: 'PHARMACY_UNAVAILABLE' })).toBe(true);
    expect(isOrderRejected({ status: 'ADMIN_REJECTED' })).toBe(true);
    expect(isOrderRejected({ status: 'CUSTOMER_REJECTED' })).toBe(true);
    expect(isOrderRejected({ status: 'CANCELLED' })).toBe(false);
    expect(isOrderCancelled({ status: 'CANCELLED' })).toBe(true);
    expect(isOrderCancelled({ status: 'PHARMACY_UNAVAILABLE' })).toBe(false);
  });

  it('enforces per-pharmacy scoping and builds combined filter clauses cleanly', () => {
    expect(pharmacyOrderScope('pharm-a')).toEqual({
      OR: [
        { assignedPharmacyId: 'pharm-a' },
        { pharmacyAssignments: { some: { pharmacyId: 'pharm-a', active: true } } },
      ],
    });
    expect(pharmacyFilterWhere('ALL')).toEqual({});
    expect(pharmacyFilterWhere('ESTIMATE_SENT')).toMatchObject({
      AND: expect.arrayContaining([{ status: 'QUOTATION_RECEIVED' }]),
    });
    expect(pharmacyFilterWhere('REJECTED_CANCELLED')).toMatchObject({
      OR: expect.arrayContaining([
        { status: { in: ['PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'ADMIN_REJECTED', 'CUSTOMER_REJECTED', 'CANCELLED'] } },
      ]),
    });
  });

  it('denies cross-pharmacy access when another pharmacy requests getOrder or listOrders', async () => {
    const orderOwnedByApollo = {
      id: 'order-apollo-1',
      publicId: 'MG-APOLLO',
      status: 'PHARMACY_ASSIGNED',
      customerId: 'cust-1',
      assignedPharmacyId: 'seed-apollo',
      pharmacyAssignments: [{ pharmacyId: 'seed-apollo', active: true }],
      deliveryAssignments: [],
    };
    const db: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue(orderOwnedByApollo),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn((ops: any[]) => Promise.all(ops)),
    };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(
      controller.getOrder('order-apollo-1', { user: { role: 'PHARMACY', sub: 'u-wellness', pharmacyId: 'seed-wellness' } })
    ).rejects.toThrow();

    await expect(
      controller.listOrders({ user: { role: 'PHARMACY', sub: 'u-wellness', pharmacyId: 'seed-wellness' } }, '1', '25', undefined, '', 'NEW_REQUESTS')
    ).resolves.toMatchObject({ data: [], total: 0 });
    expect(db.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        AND: expect.arrayContaining([pharmacyOrderScope('seed-wellness')]),
      }),
    }));
  });

  it('returns prescription metadata without customer details to the assigned pharmacy', async () => {
    const order = {
      id: 'order-pharmacy-rx',
      publicId: 'MG-PHARM-RX',
      status: 'PHARMACY_ASSIGNED',
      customerId: 'customer-private-id',
      customer: { name: 'Private Customer', phone: '+910000000000' },
      address: { line1: 'Private Address', area: 'Private Area' },
      customerNotes: 'Private note',
      specialInstructions: 'Private instruction',
      preferredPharmacy: 'Private preference',
      rejectionReason: 'Private reason',
      files: [{
        id: 'prescription-file-1',
        originalName: 'private-customer-prescription.pdf',
        mimeType: 'application/pdf',
        size: 128,
        createdAt: new Date('2026-12-12T00:00:00.000Z'),
        storageKey: 'private-storage-key',
      }],
      statusHistory: [{ toStatus: 'PHARMACY_ASSIGNED', note: 'Private status note' }],
      pharmacyAssignments: [{ pharmacyId: 'pharmacy-1', active: true }],
      deliveryAssignments: [],
    };
    const db: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const result: any = await controller.getOrder('order-pharmacy-rx', {
      user: { role: 'PHARMACY', pharmacyId: 'pharmacy-1' },
    });

    expect(result.files).toEqual([{
      id: 'prescription-file-1',
      originalName: 'Prescription',
      mimeType: 'application/pdf',
      size: 128,
      createdAt: new Date('2026-12-12T00:00:00.000Z'),
    }]);
    expect(result).not.toHaveProperty('customerId');
    expect(result).not.toHaveProperty('customer');
    expect(result).not.toHaveProperty('address');
    expect(result).not.toHaveProperty('customerNotes');
    expect(result).not.toHaveProperty('specialInstructions');
    expect(result).not.toHaveProperty('preferredPharmacy');
    expect(result).not.toHaveProperty('rejectionReason');
    expect(result.statusHistory[0]).not.toHaveProperty('note');
    expect(db.order.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      include: expect.objectContaining({
        customer: false,
        address: false,
        files: { select: { id: true, originalName: true, mimeType: true, size: true, createdAt: true } },
      }),
    }));
  });

  it('allows only the assigned pharmacy to download an order prescription', async () => {
    const assignedOrder = {
      id: 'order-pharmacy-rx',
      assignedPharmacyId: 'pharmacy-1',
      pharmacyAssignments: [{ pharmacyId: 'pharmacy-1', active: true }],
    };
    const file = {
      storageKey: 'private-storage-key',
      content: null,
      mimeType: 'application/pdf',
      originalName: 'prescription.pdf',
    };
    const storage = { read: jest.fn().mockResolvedValue(Buffer.from('prescription')) };
    const db: any = {
      order: { findUnique: jest.fn().mockResolvedValue(assignedOrder) },
      prescriptionFile: { findFirst: jest.fn().mockResolvedValue(file) },
    };
    const controller = new AppController(db, {} as any, {} as any, storage as any, {} as any, {} as any);

    await controller.downloadPrescription('order-pharmacy-rx', 'prescription-file-1', {
      user: { role: 'PHARMACY', pharmacyId: 'pharmacy-1' },
      query: { inline: 'true' },
    });
    expect(storage.read).toHaveBeenCalledWith('private-storage-key');

    await expect(controller.downloadPrescription('order-pharmacy-rx', 'prescription-file-1', {
      user: { role: 'PHARMACY', pharmacyId: 'pharmacy-2' },
      query: { inline: 'true' },
    })).rejects.toThrow();
    expect(db.prescriptionFile.findFirst).toHaveBeenCalledTimes(1);
    expect(storage.read).toHaveBeenCalledTimes(1);
  });

  it('prevents pharmacy preparation when customer approved estimate but payment is still unpaid', async () => {
    const unpaidApprovedOrder = {
      id: 'order-unpaid-1',
      status: 'CUSTOMER_APPROVED',
      paymentStatus: null,
      assignedPharmacyId: 'seed-apollo',
      pharmacyAssignments: [{ pharmacyId: 'seed-apollo', active: true }],
    };
    const tx: any = {
      order: { findUnique: jest.fn().mockResolvedValue(unpaidApprovedOrder) },
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(
      controller.startPreparing('order-unpaid-1', { user: { role: 'PHARMACY', sub: 'u-pharm', pharmacyId: 'seed-apollo' } })
    ).rejects.toThrow('Customer payment must be confirmed before preparation can begin');
  });

  it('allows pharmacy preparation after payment confirmation via PAYMENT_SUCCESSFUL or COD_PENDING', async () => {
    const codApprovedOrder = {
      id: 'order-cod-1',
      status: 'CUSTOMER_APPROVED',
      paymentStatus: 'COD_PENDING',
      customerId: 'cust-1',
      assignedPharmacyId: 'seed-apollo',
      pharmacyAssignments: [{ pharmacyId: 'seed-apollo', active: true }],
    };
    const tx: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue(codApprovedOrder),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ ...codApprovedOrder, status: 'PREPARING' }),
      },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customerNotification: { create: jest.fn().mockResolvedValue({}) },
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const updated = await controller.startPreparing('order-cod-1', {
      user: { role: 'PHARMACY', sub: 'u-pharm', pharmacyId: 'seed-apollo' },
    });
    expect(updated.status).toBe('PREPARING');
  });

  it('returns live pharmacy workflow counts with separate internal rejected and cancelled breakdowns', async () => {
    const countMock = jest.fn();
    [12, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 0, 0].forEach((n) => countMock.mockResolvedValueOnce(n));
    const db: any = { order: { count: countMock } };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const counts = await controller.getPharmacyWorkflowCounts({
      user: { role: 'PHARMACY', sub: 'u-pharm', pharmacyId: 'seed-apollo' },
    });

    expect(counts).toEqual({
      ALL: 12,
      NEW_REQUESTS: 2,
      REVIEWING: 1,
      VERIFICATION_REQUIRED: 1,
      ESTIMATE_SENT: 1,
      AWAITING_CUSTOMER_APPROVAL: 2,
      PREPARING_MEDICINES: 1,
      READY_FOR_PICKUP: 1,
      COMPLETED: 1,
      REJECTED_CANCELLED: 2,
      breakdown: {
        rejected: 1,
        cancelled: 1,
        inTransit: 0,
        failedDelivery: 0,
      },
    });
    expect(countMock).toHaveBeenCalledTimes(14);
  });

  it('builds pharmacy dashboard KPIs, top medicines, daily activity, and turnaround analytics from DB orders', async () => {
    const countMock = jest.fn();
    [2, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0].forEach((n) => countMock.mockResolvedValueOnce(n));
    const now = new Date();
    const assignedAt = new Date(now.getTime() - 20 * 60_000);
    const estAt = new Date(now.getTime() - 5 * 60_000);
    const db: any = {
      pharmacy: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'seed-apollo',
          name: 'Apollo Pharmacy Adyar',
          licenseRef: 'TN-CHN-2024-001',
        }),
      },
      order: {
        count: countMock,
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'ord-1',
            status: 'DELIVERED',
            prescriptionVerificationStatus: 'VERIFIED',
            paymentStatus: 'PAID',
            partnerPrice: 400,
            retailPrice: 450,
            pharmacySettlementAmount: 400,
            createdAt: now,
            items: [{ description: 'Dolo 650mg', quantity: 3 }],
            estimates: [{ createdAt: estAt, partnerTotal: 400, retailTotal: 450 }],
            statusHistory: [{ toStatus: 'PHARMACY_ASSIGNED', createdAt: assignedAt }],
          },
          {
            id: 'ord-2',
            status: 'PHARMACY_UNAVAILABLE',
            prescriptionVerificationStatus: 'REJECTED',
            paymentStatus: null,
            partnerPrice: null,
            retailPrice: null,
            pharmacySettlementAmount: null,
            createdAt: now,
            items: [{ description: 'Prescription attached - awaiting pharmacist review', quantity: 1 }],
            estimates: [],
            statusHistory: [{ toStatus: 'PHARMACY_ASSIGNED', createdAt: assignedAt }],
          },
        ]),
      },
    };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const dashboard = await controller.getPharmacyDashboard(
      { user: { role: 'PHARMACY', sub: 'u-pharm', pharmacyId: 'seed-apollo' } },
      '7d'
    );

    expect(dashboard.pharmacy?.name).toBe('Apollo Pharmacy Adyar');
    expect(dashboard.fulfillmentRate).toBe(50);
    expect(dashboard.topMedicines).toEqual([{ name: 'Dolo 650mg', units: 3 }]);
    expect(dashboard.dailyActivity).toHaveLength(7);
    expect(dashboard.analytics).toMatchObject({
      avgPricingTurnaroundMins: 15,
      customerApprovalRate: 100,
      totalRevenue: 400,
      quotedOrdersCount: 1,
      decidedOrdersCount: 1,
    });
  });
});

describe('Quotation, notification gating, payment, and tracking workflow', () => {
  it('sends a pharmacy quotation directly to the customer and rounds the discount once', async () => {
    const order = {
      id: 'ord-q-1',
      publicId: 'MG-Q001',
      status: 'PHARMACY_ASSIGNED',
      customerId: 'cust-1',
      assignedPharmacyId: 'pharm-1',
      prescriptionVerificationStatus: 'PENDING',
      pharmacyAssignments: [{ pharmacyId: 'pharm-1', active: true }],
    };
    const tx: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue(order),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ ...order, status: 'AWAITING_CUSTOMER_APPROVAL' }),
      },
      estimate: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation(({data}) => ({id:'est-1', ...data})),
      },
      orderItem: { deleteMany: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({}) },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customerNotification: { create: jest.fn(), findFirst: jest.fn() },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }]) },
      adminNotification: { findMany: jest.fn().mockResolvedValue([]), createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const res: any = await controller.pharmacyQuotation(
      'ord-q-1',
      { items: [{ description: 'Paracetamol 500mg', quantity: 3, unitPrice: 10.05, discountPercent: 0 }], partnerDiscountPercent: 0, partnerTotal: 30.15 },
      { user: { role: 'PHARMACY', sub: 'u-pharm-1', pharmacyId: 'pharm-1' } }
    );

    const pricing = tx.order.update.mock.calls[0][0].data;
    expect(Number(pricing.platformMargin)).toBe(30);
    expect(Number(pricing.deliveryCharge)).toBe(40);
    expect(Number(pricing.partnerDiscountPercent)).toBe(10);
    expect(Number(pricing.platformRevenue)).toBe(33.02);
    expect(Number(pricing.pharmacySettlementAmount)).toBe(27.13);
    expect(pricing.pharmacySettlementStatus).toBe('PENDING');
    expect(res.estimate.status).toBe('SENT_TO_CUSTOMER');
    expect(Number(res.estimate.partnerTotal)).toBe(27.13);
    expect(Number(res.estimate.customerTotal)).toBe(100.15);
    expect(res.order.status).toBe('AWAITING_CUSTOMER_APPROVAL');
    expect(tx.customerNotification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({customerId:'cust-1', orderId:'ord-q-1', type:'QUOTATION_RECEIVED'})
    });
    expect(tx.adminNotification.createMany).not.toHaveBeenCalled();
  });

  it('prevents admin repricing after a pharmacy has sent the quote directly', async () => {
    const order = { status: 'AWAITING_CUSTOMER_APPROVAL', estimates: [{ status: 'SENT_TO_CUSTOMER' }] };
    const tx = { order: { findUnique: jest.fn().mockResolvedValue(order), update: jest.fn() } };
    const db: any = { $transaction: (cb: any) => cb(tx) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.adminPricing('ord-q-1', { platformMargin: 0, deliveryCharge: 0 },
      { user: { role: 'ADMIN', sub: 'admin-1' } })).rejects.toThrow('already sent directly');
    expect(tx.order.update).not.toHaveBeenCalled();
  });

  it('deduplicates notifications when admin approves a legacy quotation', async () => {
    const order = {
      id: 'ord-a-1',
      publicId: 'MG-A001',
      status: 'QUOTATION_RECEIVED',
      customerId: 'cust-1',
      retailPrice: 200,
      partnerPrice: 180,
      estimates: [{ id: 'est-1', version: 1, retailTotal: 200, partnerTotal: 180, total: 200, status: 'QUOTATION_SUBMITTED', items: [{ quantity: 2, retailPrice: 100 }] }],
    };
    const tx: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue(order),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ ...order, status: 'AWAITING_CUSTOMER_APPROVAL', finalTotal: 230 }),
      },
      estimate: { update: jest.fn().mockResolvedValue({ id: 'est-1', status: 'ADMIN_APPROVED' }) },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customerNotification: {
        findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'notif-1' }),
        create: jest.fn().mockResolvedValue({ id: 'notif-1' }),
      },
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await controller.adminPricing('ord-a-1', { platformMargin: 10, deliveryCharge: 40 }, { user: { role: 'ADMIN', sub: 'u-admin-1' } });
    expect(tx.estimate.update).toHaveBeenCalledWith({
      where: { id: 'est-1' },
      data: expect.objectContaining({ status: 'ADMIN_APPROVED' }),
    });
    expect(tx.customerNotification.create).toHaveBeenCalledTimes(1);
    expect(tx.customerNotification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ customerId: 'cust-1', orderId: 'ord-a-1', type: 'QUOTATION_RECEIVED' }),
    });

    tx.order.findUnique.mockResolvedValue({ ...order, status: 'AWAITING_CUSTOMER_APPROVAL' });
    await controller.adminPricing('ord-a-1', { platformMargin: 10, deliveryCharge: 40 }, { user: { role: 'ADMIN', sub: 'u-admin-1' } });
    expect(tx.customerNotification.create).toHaveBeenCalledTimes(1);
  });

  it('redacts unapproved pharmacy quotations, pricing, and tracking before customer payment', async () => {
    const pharmacyQuoteOrder: any = {
      id: 'ord-red-1',
      publicId: 'MG-RED1',
      status: 'QUOTATION_RECEIVED',
      paymentStatus: null,
      customerId: 'cust-1',
      retailPrice: 200,
      platformMargin: 20,
      deliveryCharge: 40,
      customerMedicinePrice: 200,
      finalTotal: 240,
      estimates: [{ id: 'est-1', status: 'QUOTATION_SUBMITTED', retailTotal: 200, partnerTotal: 170, items: [{ description: 'Rx', retailPrice: 200 }] }],
      deliveryAssignments: [{ id: 'da-1', status: 'ASSIGNED' }],
      pharmacyAssignments: [{ pharmacyId: 'pharm-1', active: true }],
      statusHistory: [{ toStatus: 'QUOTATION_RECEIVED', note: 'Pharmacy quotation v1 submitted: Subtotal ₹200' }],
    };
    const unpaidApprovedOrder: any = {
      ...pharmacyQuoteOrder,
      id: 'ord-red-2',
      status: 'CUSTOMER_APPROVED',
      estimates: [{ id: 'est-2', status: 'CUSTOMER_APPROVED', retailTotal: 200, partnerTotal: 170, customerTotal: 240, items: [{ description: 'Rx', retailPrice: 200 }] }],
    };
    const db: any = {
      order: { findUnique: jest.fn().mockResolvedValueOnce(pharmacyQuoteOrder).mockResolvedValueOnce(unpaidApprovedOrder) },
    };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const view1: any = await controller.getOrder('ord-red-1', { user: { role: 'CUSTOMER', customerId: 'cust-1' } });
    expect(view1.estimates).toEqual([]);
    expect(view1.finalTotal).toBeNull();
    expect(view1.retailPrice).toBeNull();
    expect(view1.trackingActive).toBe(false);
    expect(view1.deliveryAssignments).toEqual([]);
    expect(view1.statusHistory[0].note).toBe('Request under pharmacy & admin review');

    const view2: any = await controller.getOrder('ord-red-2', { user: { role: 'CUSTOMER', customerId: 'cust-1' } });
    expect(view2.estimates).toHaveLength(1);
    expect(view2.finalTotal).toBe(240);
    expect(view2.trackingActive).toBe(false);
    expect(view2.deliveryAssignments).toEqual([]);
  });

  it('rejects customer quotation decision on unapproved pharmacy quotes and payment before approval', async () => {
    const unapprovedOrder = {
      id: 'ord-blk-1',
      status: 'QUOTATION_RECEIVED',
      customerId: 'cust-1',
      estimates: [{ id: 'est-1', status: 'QUOTATION_SUBMITTED' }],
      pharmacyAssignments: [],
    };
    const tx: any = { order: { findUnique: jest.fn().mockResolvedValue(unapprovedOrder) } };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(
      controller.customerQuotationDecision('ord-blk-1', { decision: 'ACCEPT' }, { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } })
    ).rejects.toThrow('Quotation is not awaiting customer decision');

    await expect(
      controller.checkoutOrder('ord-blk-1', { paymentMethod: 'ONLINE' }, { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } })
    ).rejects.toThrow('Final quotation must be approved before payment');
  });

  it('keeps tracking disabled on PAYMENT_PENDING and PAYMENT_FAILED and blocks tracking links', async () => {
    const approvedOrder = {
      id: 'ord-pay-pf',
      publicId: 'MG-PF1',
      status: 'CUSTOMER_APPROVED',
      paymentStatus: null,
      customerId: 'cust-1',
      assignedPharmacyId: 'pharm-1',
      estimates: [{ id: 'est-1', status: 'CUSTOMER_APPROVED' }],
      pharmacyAssignments: [{ pharmacyId: 'pharm-1', active: true }],
    };
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      order: {
        findUnique: jest.fn().mockResolvedValue(approvedOrder),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn()
          .mockResolvedValueOnce({ ...approvedOrder, status: 'PAYMENT_PENDING', paymentStatus: 'PENDING' })
          .mockResolvedValueOnce({ ...approvedOrder, status: 'PAYMENT_FAILED', paymentStatus: 'FAILED' }),
      },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customerNotification: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) },
      adminNotification: { createMany: jest.fn() },
      pharmacyNotification: { create: jest.fn() },
      deliveryPartnerNotification: { createMany: jest.fn() },
    };
    const db: any = {
      $transaction: jest.fn((cb: any) => cb(tx)),
      order: { findUnique: jest.fn().mockResolvedValue({ id: 'ord-pay-pf', publicId: 'MG-PF1', status: 'PAYMENT_PENDING', paymentStatus: 'PENDING' }) },
    };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const pendingRes: any = await controller.checkoutOrder(
      'ord-pay-pf',
      { paymentMethod: 'ONLINE', paymentOutcome: 'PENDING' },
      { user: { role: 'CUSTOMER', sub: 'u-c1', customerId: 'cust-1' } }
    );
    expect(pendingRes.trackingActive).toBe(false);
    expect(pendingRes.paymentStatus).toBe('PENDING');
    expect(tx.adminNotification.createMany).not.toHaveBeenCalled();
    expect(tx.pharmacyNotification.create).not.toHaveBeenCalled();
    expect(tx.deliveryPartnerNotification.createMany).not.toHaveBeenCalled();

    tx.order.findUnique.mockResolvedValue({ ...approvedOrder, status: 'PAYMENT_PENDING', paymentStatus: 'PENDING' });
    const failedRes: any = await controller.checkoutOrder(
      'ord-pay-pf',
      { paymentMethod: 'ONLINE', paymentOutcome: 'FAILED' },
      { user: { role: 'CUSTOMER', sub: 'u-c1', customerId: 'cust-1' } }
    );
    expect(failedRes.trackingActive).toBe(false);
    expect(failedRes.paymentStatus).toBe('FAILED');
    expect(tx.adminNotification.createMany).not.toHaveBeenCalled();

    await expect(controller.createTrackingLink('ord-pay-pf')).rejects.toThrow('after payment is confirmed');
  });

  it('activates tracking and notifies customer, admin, pharmacy, and active delivery partners once on successful online payment', async () => {
    const retryableOrder = {
      id: 'ord-pay-ok',
      publicId: 'MG-OK1',
      status: 'PAYMENT_FAILED',
      paymentStatus: 'FAILED',
      customerId: 'cust-1',
      address: { postalCode: '600020' },
      assignedPharmacyId: 'pharm-1',
      estimates: [{ id: 'est-1', status: 'ADMIN_APPROVED' }],
      pharmacyAssignments: [{ pharmacyId: 'pharm-1', active: true }],
    };
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      order: {
        findUnique: jest.fn().mockResolvedValue(retryableOrder),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ ...retryableOrder, status: 'PAYMENT_SUCCESSFUL', paymentStatus: 'PAID' }),
      },
      estimate: { update: jest.fn().mockResolvedValue({}) },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customerNotification: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }]) },
      adminNotification: { findMany: jest.fn().mockResolvedValue([]), createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      pharmacyNotification: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) },
      serviceArea: { findMany: jest.fn().mockResolvedValue([{ id: 'area-1' }]) },
      deliveryPartner: { findMany: jest.fn().mockResolvedValue([{ id: 'dp-1' }]) },
      deliveryPartnerNotification: { findMany: jest.fn().mockResolvedValue([]), createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const res: any = await controller.processOrderPayment(
      'ord-pay-ok',
      { paymentMethod: 'ONLINE', paymentOutcome: 'SUCCESS', paymentRef: 'UPI-889900' },
      { user: { role: 'CUSTOMER', sub: 'u-c1', customerId: 'cust-1' } }
    );
    expect(res.success).toBe(true);
    expect(res.trackingActive).toBe(true);
    expect(res.paymentStatus).toBe('PAID');
    expect(res.paymentRef).toBe('UPI-889900');
    expect(tx.customerNotification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ customerId: 'cust-1', type: 'ORDER_PAYMENT_SUCCESSFUL' }),
    });
    expect(tx.adminNotification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ recipientId: 'admin-1', type: 'PAYMENT_RECEIVED', resourceId: 'ord-pay-ok' })],
    });
    expect(tx.pharmacyNotification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ pharmacyId: 'pharm-1', type: 'PAYMENT_CONFIRMED_PREPARING', resourceId: 'ord-pay-ok' }),
    });
    expect(tx.deliveryPartnerNotification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ partnerId: 'dp-1', type: 'ORDER_PAYMENT_CONFIRMED', resourceId: 'ord-pay-ok' })],
    });
    expect(tx.serviceArea.findMany).toHaveBeenCalledWith({
      where: { active: true, postalCode: '600020' },
      select: { id: true },
    });
    expect(tx.deliveryPartner.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        serviceAreas: { some: { serviceAreaId: { in: ['area-1'] } } },
      }),
    }));

    // Idempotent repeat payment returns alreadyConfirmed without duplicate notifications
    tx.order.findUnique.mockResolvedValue({ ...retryableOrder, status: 'PAYMENT_SUCCESSFUL', paymentStatus: 'PAID', paymentRef: 'UPI-889900' });
    const repeatRes: any = await controller.checkoutOrder(
      'ord-pay-ok',
      { paymentMethod: 'ONLINE' },
      { user: { role: 'CUSTOMER', sub: 'u-c1', customerId: 'cust-1' } }
    );
    expect(repeatRes.alreadyConfirmed).toBe(true);
    expect(tx.customerNotification.create).toHaveBeenCalledTimes(1);
    expect(tx.adminNotification.createMany).toHaveBeenCalledTimes(1);
    expect(tx.pharmacyNotification.create).toHaveBeenCalledTimes(1);
    expect(tx.deliveryPartnerNotification.createMany).toHaveBeenCalledTimes(1);
  });

  it('denies delivery partner access via getOrder before order is ready for pickup and reuses idempotencyKey on order creation', async () => {
    const db: any = {
      order: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({ id: 'ord-prep', status: 'PREPARING', customerId: 'c1', deliveryAssignments: [], pharmacyAssignments: [] })
          .mockResolvedValueOnce({ id: 'ord-existing', publicId: 'MG-EX1', customerId: 'cust-1' }),
      },
    };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(
      controller.getOrder('ord-prep', { user: { role: 'DELIVERY', deliveryPartnerId: 'dp-1' } })
    ).rejects.toThrow();

    const dupOrder = await controller.createCustomerOrder(
      { phone: '9876543210', idempotencyKey: 'idem-123', items: JSON.stringify([{ medicineId: 'm1', quantity: 1 }]) } as any,
      undefined,
      { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } }
    );
    expect(dupOrder).toEqual({ id: 'ord-existing', publicId: 'MG-EX1', customerId: 'cust-1' });
  });

  it('lists verified partner pharmacies with hours and PIN availability and rejects ineligible pharmacy selection', async () => {
    const db: any = {
      pharmacy: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'pharm-1',
            name: 'Apollo Pharmacy',
            area: 'Adyar',
            addressLine1: '12 LB Road',
            city: 'Chennai',
            state: 'TN',
            postalCode: '600020',
            openingTime: '08:00 AM',
            closingTime: '10:00 PM',
            licenseRef: 'DL-TN/2024',
            phone: '04424410022',
            logoUrl: null,
          },
        ]),
      },
      medicine: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'med-1', name: 'Dolo', strength: '650mg', dosageForm: 'Tablet', active: true },
        ]),
      },
      $transaction: jest.fn(async (cb: any) =>
        cb({
          customer: {
            findUnique: jest.fn().mockResolvedValue({ id: 'cust-1' }),
            update: jest.fn().mockResolvedValue({ id: 'cust-1' }),
          },
          address: { findFirst: jest.fn().mockResolvedValue({ id: 'addr-1', postalCode: '600020' }) },
          serviceArea: {
            findMany: jest.fn().mockResolvedValue([{ id: 'sa-1', pharmacies: [{ pharmacyId: 'pharm-1' }] }]),
          },
          pharmacy: { findFirst: jest.fn().mockResolvedValue(null) },
        })
      ),
    };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);

    const listed = await controller.availablePharmacies('600020');
    expect(listed).toEqual([
      expect.objectContaining({
        id: 'pharm-1',
        name: 'Apollo Pharmacy',
        operatingHours: '08:00 AM – 10:00 PM',
        isOpen: true,
        coverage: 'Serves PIN 600020',
      }),
    ]);

    await expect(
      controller.createCustomerOrder(
        {
          phone: '9876543210',
          addressId: 'addr-1',
          pharmacyId: 'pharm-other',
          pharmacyRouting: 'ONLY',
          items: JSON.stringify([{ medicineId: 'med-1', quantity: 1 }]),
        } as any,
        undefined,
        { user: { role: 'CUSTOMER', sub: 'u-1', customerId: 'cust-1' } }
      )
    ).rejects.toThrow('Choose a pharmacy serving your delivery PIN code.');

    const noPhoneTx: any = {
      customer: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'cust-google', phone: null }) },
      address: { findFirst: jest.fn().mockResolvedValue({ id: 'addr-1', postalCode: '600020' }) },
      serviceArea: { findMany: jest.fn().mockResolvedValue([{ id: 'sa-1', pharmacies: [{ pharmacyId: 'pharm-1' }] }]) },
      order: {
        create: jest.fn().mockResolvedValue({ id: 'ord-google', publicId: 'MG-G1', status: 'PRESCRIPTION_SUBMITTED', customerId: 'cust-google' }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      customerNotification: { create: jest.fn().mockResolvedValue({}) },
      pharmacyNotification: { createMany: jest.fn().mockResolvedValue({}) },
    };
    db.$transaction = jest.fn((cb: any) => cb(noPhoneTx));

    const googleOrder = await controller.createCustomerOrder(
      {
        phone: '',
        addressId: 'addr-1',
        items: JSON.stringify([{ medicineId: 'med-1', quantity: 1 }]),
      } as any,
      undefined,
      { user: { role: 'CUSTOMER', sub: 'u-google', customerId: 'cust-google' } }
    );
    expect(googleOrder).toMatchObject({ id: 'ord-google', publicId: 'MG-G1' });
  });
});
