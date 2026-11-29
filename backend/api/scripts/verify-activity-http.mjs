// Compile the API first. This boots only Activity with synthetic dependencies;
// it does not start production workers or connect to a database.
import "reflect-metadata";
import assert from "node:assert/strict";
import { Module, UnauthorizedException, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { ActivityController } from "../dist/activity/activity.controller.js";
import { ActivityService } from "../dist/activity/activity.service.js";
import { AuthService } from "../dist/auth/auth.service.js";

const eventId = "01a12345-1234-7123-8123-123456789abc";
const storeId = "01a12345-1234-7123-8123-123456789abd";
const otherStore = "01a12345-1234-7123-8123-123456789abe";
let canView = true,
  canExport = true;
const queries = [],
  exports = [];
const row = {
  id: eventId,
  organizationId: storeId,
  storeId: null,
  actorUserId: "viewer",
  actorSnapshot: null,
  actorUser: {
    id: "viewer",
    displayName: "=1+2",
    email: "viewer@example.test",
  },
  organization: { id: storeId, name: "Fixture Store" },
  action: "USER_UPDATED",
  resourceType: "user",
  resourceId: eventId,
  requestId: "fixture-request",
  createdAt: new Date("2026-11-01T00:00:00Z"),
  metadata: {
    before: { status: "ACTIVE", password: "never-return" },
    after: { status: "DISABLED" },
    ip_address: "127.0.0.1",
    effective_user: { email: "effective@example.test", name: "Effective user" },
  },
};
const activity = new ActivityService(
  {
    auditLog: {
      findMany: async (query) => {
        queries.push(query);
        return [row];
      },
      findFirst: async ({ where }) => (where.id === eventId ? row : null),
      create: async (query) => {
        exports.push(query);
        return {};
      },
    },
  },
  { hasPermission: async () => false },
  {
    effectivePermissions: async (_actor, requested) => ({
      permissions:
        requested === storeId && canView
          ? ["audit.view", ...(canExport ? ["audit.export"] : [])]
          : [],
    }),
  },
  {
    getCurrentStore: async () => ({
      store: { id: storeId, name: "Fixture Store" },
      impersonation: null,
    }),
  },
  { jwtAccessSecret: "synthetic-http-test-only" },
);
class VerificationModule {}
Module({
  controllers: [ActivityController],
  providers: [
    { provide: ActivityService, useValue: activity },
    {
      provide: AuthService,
      useValue: {
        requireAccessUser: async (header) => {
          if (header !== "Bearer fixture") throw new UnauthorizedException();
          return { id: "viewer", authSessionId: "fixture-session" };
        },
      },
    },
  ],
})(VerificationModule);
const app = await NestFactory.create(VerificationModule, new FastifyAdapter(), {
  logger: false,
});
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);
await app.init();
await app.getHttpAdapter().getInstance().ready();
const inject = (url, authenticated = true) =>
  app.inject({
    method: "GET",
    url: `/api/v1/activity/${url}`,
    headers: authenticated ? { authorization: "Bearer fixture" } : {},
  });
try {
  const endpoints = [
    "access",
    "events",
    `events/${eventId}`,
    "stores",
    "export",
  ];
  for (const endpoint of endpoints)
    assert.equal((await inject(endpoint, false)).statusCode, 401, endpoint);
  for (const query of [
    "pageSize=500",
    "storeId=bad",
    "from=bad",
    "status=ACTIVE",
    "extra=1",
    "sort=invalid",
    "effectiveUser=" + "a".repeat(161),
  ])
    assert.equal((await inject(`events?${query}`)).statusCode, 400, query);
  assert.equal((await inject("events/bad")).statusCode, 400);
  assert.equal((await inject(`events?storeId=${otherStore}`)).statusCode, 403);
  assert.equal((await inject("stores")).statusCode, 403);
  const access = await inject("access");
  assert.equal(access.statusCode, 200);
  assert.equal(access.headers["cache-control"], "no-store");
  assert.equal(access.json().scope.kind, "STORE");
  const events = await inject(
    "events?pageSize=50&sort=oldest&effectiveUser=effective%40example.test",
  );
  assert.equal(events.statusCode, 200);
  assert.equal(events.json().pagination.pageSize, 50);
  assert.equal(events.json().data[0].ipAddress, "127.0.0.1");
  assert.equal(
    events.json().data[0].effectiveUser.email,
    "effective@example.test",
  );
  assert.match(JSON.stringify(queries.at(-1).where), /effective_user/);
  assert.equal(events.headers["cache-control"], "no-store");
  assert.equal(queries.at(-1).orderBy[0].createdAt, "asc");
  assert.match(JSON.stringify(queries.at(-1).where), new RegExp(storeId));
  const detail = await inject(`events/${eventId}`);
  assert.equal(detail.statusCode, 200);
  assert(!detail.body.includes("never-return"));
  assert.deepEqual(detail.json().metadata.before, { status: "ACTIVE" });
  assert.equal((await inject(`events/${otherStore}`)).statusCode, 404);
  const csv = await inject("export");
  assert.equal(csv.statusCode, 200);
  assert.match(csv.headers["content-type"], /^text\/csv/);
  assert.equal(csv.headers["cache-control"], "no-store");
  assert.match(csv.headers["content-disposition"], /attachment/);
  assert(csv.body.includes('"\t=1+2"'));
  assert.equal(exports.length, 1);
  canExport = false;
  assert.equal((await inject("export")).statusCode, 403);
  canView = false;
  for (const endpoint of endpoints)
    assert.equal((await inject(endpoint)).statusCode, 403, endpoint);
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle("Activity verification").build(),
  );
  assert.equal(Object.keys(document.paths).length, 5);
  console.log(
    "Activity HTTP smoke passed: 5 authenticated routes, DTO validation, scope, details, no-store, CSV permissions/redaction/auditing and OpenAPI generation.",
  );
} finally {
  await app.close();
}
