import test from 'node:test';
import assert from 'node:assert/strict';
import { toDate, fullName, initials, relativeTime, cx, eventDay, eventTime, eventFullDate, eventColor } from '../../src/lib/format.js';
import { buildSearchTokens, MAX_PREFIX } from '../../src/lib/search.js';
import { activityName } from '../../src/lib/activities.js';
import { teamIdFromName, canPostOnTeam, isTeamMember } from '../../src/lib/teamHelpers.js';
import { directConversationId } from '../../src/lib/messageHelpers.js';
import { cleanMember, roleLabel, isContactable } from '../../src/lib/rosterHelpers.js';
const cases = [
 ['format: full name',()=>assert.equal(fullName({firstName:'John',lastName:'Smith'}),'John Smith')],
 ['format: missing last name',()=>assert.equal(fullName({firstName:'John'}),'John')],
 ['format: missing profile',()=>assert.equal(fullName(null),'')],
 ['format: initials',()=>assert.equal(initials(' John  Smith '),'JS')],
 ['format: blank name',()=>assert.equal(initials(' '),'?')],
 ['format: invalid string',()=>assert.equal(toDate('invalid'),null)],
 ['format: null timestamp',()=>assert.equal(toDate(null),null)],
 ['format: ISO date',()=>assert.deepEqual(toDate('2026-12-06T00:00:00Z'),new Date('2026-12-06T00:00:00Z'))],
 ['format: Firestore timestamp shape',()=>assert.deepEqual(toDate({toDate:()=>new Date(123)}),new Date(123))],
 ['format: relative time',()=>assert.equal(relativeTime(new Date(0),new Date(60000)),'1m ago')],
 ['format: conditional classes',()=>assert.equal(cx('a',false,'b'),'a b')],
 ['format: all-day event time',()=>assert.equal(eventTime('2026-12-06',null,true),'All day')],
 ['format: all-day date UTC',()=>assert.equal(eventDay('2026-12-06',true).day,new Date('2026-12-06').toLocaleDateString(undefined,{day:'numeric',timeZone:'UTC'}))],
 ['format: same-day event date',()=>assert.equal(eventFullDate('2026-12-06','2026-12-06',true),eventFullDate('2026-12-06',null,true))],
 ['format: public event color',()=>assert.equal(eventColor({visibility:'public'}),'var(--crimson)')],
 ['format: private event color',()=>assert.equal(eventColor({visibility:'team'}),'var(--silver)')],
 ['search: prefixes',()=>assert.deepEqual(buildSearchTokens('John'),['j','jo','joh','john'])],
 ['search: lowercase',()=>assert.ok(buildSearchTokens('JOHN').includes('john'))],
 ['search: duplicates',()=>{const t=buildSearchTokens('John','john');assert.equal(t.length,new Set(t).size)}],
 ['search: empty',()=>assert.deepEqual(buildSearchTokens(''),[])],
 ['search: prefix boundary',()=>assert.ok(buildSearchTokens('abcdefghijklmnopqrst').every(t=>t.length<=MAX_PREFIX))],
 ['activity: sport',()=>assert.equal(activityName('sport','ice-hockey'),'Ice Hockey')],
 ['activity: club',()=>assert.equal(activityName('club','art'),'Art')],
 ['activity: unknown',()=>assert.equal(activityName('club','unknown'),'unknown')],
 ['teams: normalize name',()=>assert.equal(teamIdFromName(' SJU Ice Hockey! '),'sju-ice-hockey')],
 ['teams: invalid name',()=>assert.equal(teamIdFromName('!!!'),'')],
 ['teams: coach can post',()=>assert.equal(canPostOnTeam({admins:['coach']},'coach'),true)],
 ['teams: authorized player can post',()=>assert.equal(canPostOnTeam({posters:['player']},'player'),true)],
 ['teams: follower cannot post',()=>assert.equal(canPostOnTeam({admins:['coach']},'follower'),false)],
 ['teams: signed out cannot post',()=>assert.equal(canPostOnTeam({},null),false)],
 ['teams: member',()=>assert.equal(isTeamMember({members:['player']},'player'),true)],
 ['messages: stable ID',()=>assert.equal(directConversationId('a','b'),directConversationId('b','a'))],
 ['messages: expected ID',()=>assert.equal(directConversationId('b','a'),'dm_a_b')],
 ['roster: valid input',()=>{const m=cleanMember({name:' John ',role:'player',number:'12'});assert.equal(m.name,'John');assert.equal(m.number,12)}],
 ['roster: blank name',()=>assert.throws(()=>cleanMember({name:' ',role:'player'}),/Name is required/)],
 ['roster: invalid role',()=>assert.throws(()=>cleanMember({name:'John',role:'invalid'}),/choose a role/)],
 ['roster: negative number',()=>assert.throws(()=>cleanMember({name:'John',role:'player',number:-1}),/whole number/)],
 ['roster: fractional number',()=>assert.throws(()=>cleanMember({name:'John',role:'player',number:1.5}),/whole number/)],
 ['roster: zero number',()=>assert.equal(cleanMember({name:'John',role:'player',number:0}).number,0)],
 ['roster: missing custom role',()=>assert.throws(()=>cleanMember({name:'John',role:'other'}),/role name/)],
 ['roster: custom label',()=>assert.equal(roleLabel({role:'other',customRole:'Captain'}),'Captain')],
 ['roster: coach label',()=>assert.equal(roleLabel({role:'coach'}),'Coach')],
 ['roster: contact preference',()=>{assert.equal(isContactable({contactable:true}),true);assert.equal(isContactable({}),false)}],
];
for(const [name,fn] of cases)test(name,fn);
