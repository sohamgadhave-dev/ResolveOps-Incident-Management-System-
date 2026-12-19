import { IncidentModel } from '../models/incident.js';
import { accessFilter } from '../repositories/incidents.js';
import type { Actor } from '../domain/incident.js';

export function averageDuration(
  records: { createdAt: Date; end: Date | null }[],
) {
  const durations = records
    .filter((r) => r.end && r.end >= r.createdAt)
    .map((r) => r.end!.getTime() - r.createdAt.getTime());
  return durations.length
    ? durations.reduce((a, b) => a + b, 0) / durations.length
    : null;
}

export class AnalyticsService {
  async get(actor: Actor) {
    const resolved = { $in: ['$status', ['RESOLVED', 'CLOSED']] };
    const validTime = (field: string) => ({
      $and: [{ $ne: [field, null] }, { $gte: [field, '$createdAt'] }],
    });
    const group = (field: string) => [
      { $group: { _id: field, count: { $sum: 1 } } },
    ];
    const [result] = await IncidentModel.aggregate([
      { $match: accessFilter(actor) },
      {
        $facet: {
          status: group('$status'),
          priority: group('$priority'),
          category: group('$category'),
          trends: [
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: '%Y-%m-%d',
                    date: '$createdAt',
                    timezone: 'UTC',
                  },
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ],
          summary: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                resolved: {
                  $sum: {
                    $cond: [
                      { $and: [resolved, validTime('$resolvedAt')] },
                      1,
                      0,
                    ],
                  },
                },
                met: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          resolved,
                          validTime('$resolvedAt'),
                          { $eq: ['$slaBreachedAt', null] },
                          { $lte: ['$resolvedAt', '$slaDeadline'] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                overdue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          {
                            $in: [
                              '$status',
                              ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'],
                            ],
                          },
                          { $lte: ['$slaDeadline', new Date()] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                meanAcknowledgeMs: {
                  $avg: {
                    $cond: [
                      validTime('$acknowledgedAt'),
                      { $subtract: ['$acknowledgedAt', '$createdAt'] },
                      null,
                    ],
                  },
                },
                meanResolveMs: {
                  $avg: {
                    $cond: [
                      { $and: [resolved, validTime('$resolvedAt')] },
                      { $subtract: ['$resolvedAt', '$createdAt'] },
                      null,
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    ]);
    const summary = result?.summary?.[0];
    return {
      total: summary?.total ?? 0,
      overdue: summary?.overdue ?? 0,
      resolved: summary?.resolved ?? 0,
      slaCompliance: summary?.resolved ? summary.met / summary.resolved : null,
      meanAcknowledgeMs: summary?.meanAcknowledgeMs ?? null,
      meanResolveMs: summary?.meanResolveMs ?? null,
      byStatus: result?.status ?? [],
      byPriority: result?.priority ?? [],
      byCategory: result?.category ?? [],
      trends: result?.trends ?? [],
    };
  }
}
