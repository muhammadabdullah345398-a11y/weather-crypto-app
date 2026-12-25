import { defineRailway, mysql, project, service } from "railway/iac";
export default defineRailway(() => {
 const database=mysql("AtmosX MySQL");
 const web=service("AtmosX Web Application",{build:{builder:"RAILPACK",buildCommand:"npm run build"},start:"npm run start",preDeploy:"npm run db:migrate",preDeployTimeoutSeconds:300,healthcheck:"/api/health",healthcheckTimeout:90,deploy:{restartPolicyType:"ON_FAILURE",restartPolicyMaxRetries:5},env:{MYSQL_URL:database.env.MYSQL_URL,NODE_ENV:"production",BETTER_AUTH_SECRET:{generator:"${{secret(64)}}",isSealed:true}}});
 return project("AtmosX",{resources:[database,web],variables:{ignore:["AtmosX Web Application/BETTER_AUTH_URL","AtmosX Web Application/COINGECKO_API_KEY"]}});
});