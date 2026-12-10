import './load-env';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
async function bootstrap(){
  const app=await NestFactory.create(AppModule,{rawBody:true});
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));
  app.use(json({limit:'15mb'}));
  app.use(urlencoded({limit:'15mb',extended:true}));
  app.enableCors({origin:(process.env.CORS_ORIGINS||'http://localhost:5173,http://localhost:5174,http://localhost:5176,http://localhost:5177').split(','),credentials:true});
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));
  const docs=new DocumentBuilder().setTitle('ZIVIPLUS API').setDescription('Role-scoped medicine order operations API').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('api/docs',app,SwaggerModule.createDocument(app,docs));
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT)||3000,'0.0.0.0');
}
bootstrap();
