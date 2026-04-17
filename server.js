require('dotenv').config();
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3');

const databaseUrl = process.env.DATABASE_URL || 'file:./gym.db';
console.log('Connecting to database:', databaseUrl);

const adapter = new PrismaBetterSqlite3({
  url: databaseUrl,
});
const prisma = new PrismaClient({ adapter });
const app = express();

app.use(express.json());

// ==================== MEMBERS ENDPOINTS ====================

// Get all members
app.get('/members', async (req, res) => {
  try {
    const members = await prisma.member.findMany({
      include: {
        memberships: {
          include: {
            subscription: true
          }
        },
        payments: true
      }
    });
    res.json(members);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get member by ID
app.get('/members/:id', async (req, res) => {
  try {
    const member = await prisma.member.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        memberships: {
          include: {
            subscription: true,
            payments: true
          },
          orderBy: {
            start_date: 'desc'
          }
        },
        payments: {
          include: {
            membership: {
              include: {
                subscription: true
              }
            }
          },
          orderBy: {
            payment_date: 'desc'
          }
        }
      }
    });
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }
    res.json(member);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new member
app.post('/members', async (req, res) => {
  try {
    const member = await prisma.member.create({
      data: req.body
    });
    res.status(201).json(member);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update member
app.put('/members/:id', async (req, res) => {
  try {
    const member = await prisma.member.update({
      where: { id: Number(req.params.id) },
      data: req.body
    });
    res.json(member);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete member
app.delete('/members/:id', async (req, res) => {
  try {
    await prisma.member.delete({
      where: { id: Number(req.params.id) }
    });
    res.json({ message: 'Member deleted successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Search members
app.get('/members/search/:query', async (req, res) => {
  try {
    const members = await prisma.member.findMany({
      where: {
        OR: [
          { full_name: { contains: req.params.query } },
          { email: { contains: req.params.query } },
          { phone: { contains: req.params.query } }
        ]
      },
      include: {
        memberships: {
          where: {
            is_active: true
          },
          include: {
            subscription: true
          }
        }
      }
    });
    res.json(members);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== SUBSCRIPTIONS ENDPOINTS ====================

// Get all subscriptions
app.get('/subscriptions', async (req, res) => {
  try {
    const subscriptions = await prisma.subscription.findMany({
      include: {
        memberships: {
          include: {
            member: true
          }
        }
      }
    });
    res.json(subscriptions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get subscription by ID
app.get('/subscriptions/:id', async (req, res) => {
  try {
    const subscription = await prisma.subscription.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        memberships: {
          include: {
            member: true,
            payments: true
          }
        }
      }
    });
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }
    res.json(subscription);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new subscription
app.post('/subscriptions', async (req, res) => {
  try {
    const subscription = await prisma.subscription.create({
      data: req.body
    });
    res.status(201).json(subscription);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update subscription
app.put('/subscriptions/:id', async (req, res) => {
  try {
    const subscription = await prisma.subscription.update({
      where: { id: Number(req.params.id) },
      data: req.body
    });
    res.json(subscription);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete subscription
app.delete('/subscriptions/:id', async (req, res) => {
  try {
    await prisma.subscription.delete({
      where: { id: Number(req.params.id) }
    });
    res.json({ message: 'Subscription deleted successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== MEMBERSHIPS ENDPOINTS ====================

// Get all memberships
app.get('/memberships', async (req, res) => {
  try {
    const memberships = await prisma.membership.findMany({
      include: {
        member: true,
        subscription: true,
        payments: true
      },
      orderBy: {
        start_date: 'desc'
      }
    });
    res.json(memberships);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get membership by ID
app.get('/memberships/:id', async (req, res) => {
  try {
    const membership = await prisma.membership.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        member: true,
        subscription: true,
        payments: true
      }
    });
    if (!membership) {
      return res.status(404).json({ error: 'Membership not found' });
    }
    res.json(membership);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new membership
app.post('/memberships', async (req, res) => {
  try {
    const { memberId, subscriptionId, start_date } = req.body;
    
    // Get subscription to calculate end date
    const subscription = await prisma.subscription.findUnique({
      where: { id: subscriptionId }
    });
    
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }
    
    // Calculate end date based on subscription duration
    const startDate = new Date(start_date);
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + subscription.duration_months);
    
    const membership = await prisma.membership.create({
      data: {
        memberId,
        subscriptionId,
        start_date: startDate,
        end_date: endDate,
        is_active: true
      },
      include: {
        member: true,
        subscription: true
      }
    });
    
    res.status(201).json(membership);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update membership
app.put('/memberships/:id', async (req, res) => {
  try {
    const membership = await prisma.membership.update({
      where: { id: Number(req.params.id) },
      data: req.body,
      include: {
        member: true,
        subscription: true
      }
    });
    res.json(membership);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Toggle membership active status
app.patch('/memberships/:id/toggle', async (req, res) => {
  try {
    const membership = await prisma.membership.findUnique({
      where: { id: Number(req.params.id) }
    });
    
    const updated = await prisma.membership.update({
      where: { id: Number(req.params.id) },
      data: {
        is_active: !membership.is_active
      },
      include: {
        member: true,
        subscription: true
      }
    });
    
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete membership
app.delete('/memberships/:id', async (req, res) => {
  try {
    await prisma.membership.delete({
      where: { id: Number(req.params.id) }
    });
    res.json({ message: 'Membership deleted successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get active memberships
app.get('/memberships/active/all', async (req, res) => {
  try {
    const memberships = await prisma.membership.findMany({
      where: {
        is_active: true,
        end_date: {
          gte: new Date()
        }
      },
      include: {
        member: true,
        subscription: true,
        payments: true
      },
      orderBy: {
        end_date: 'asc'
      }
    });
    res.json(memberships);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get expiring memberships (next 7 days)
app.get('/memberships/expiring/soon', async (req, res) => {
  try {
    const today = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    
    const memberships = await prisma.membership.findMany({
      where: {
        is_active: true,
        end_date: {
          gte: today,
          lte: nextWeek
        }
      },
      include: {
        member: true,
        subscription: true
      },
      orderBy: {
        end_date: 'asc'
      }
    });
    res.json(memberships);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== PAYMENTS ENDPOINTS ====================

// Get all payments
app.get('/payments', async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      include: {
        member: true,
        membership: {
          include: {
            subscription: true
          }
        }
      },
      orderBy: {
        payment_date: 'desc'
      }
    });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get payment by ID
app.get('/payments/:id', async (req, res) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        member: true,
        membership: {
          include: {
            subscription: true
          }
        }
      }
    });
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    res.json(payment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new payment
app.post('/payments', async (req, res) => {
  try {
    const payment = await prisma.payment.create({
      data: req.body,
      include: {
        member: true,
        membership: true
      }
    });
    res.status(201).json(payment);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update payment
app.put('/payments/:id', async (req, res) => {
  try {
    const payment = await prisma.payment.update({
      where: { id: Number(req.params.id) },
      data: req.body,
      include: {
        member: true
      }
    });
    res.json(payment);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete payment
app.delete('/payments/:id', async (req, res) => {
  try {
    await prisma.payment.delete({
      where: { id: Number(req.params.id) }
    });
    res.json({ message: 'Payment deleted successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get payments by date range
app.get('/payments/range/:start/:end', async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      where: {
        payment_date: {
          gte: new Date(req.params.start),
          lte: new Date(req.params.end)
        }
      },
      include: {
        member: true,
        membership: {
          include: {
            subscription: true
          }
        }
      },
      orderBy: {
        payment_date: 'asc'
      }
    });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== DASHBOARD / STATS ENDPOINTS ====================

// Get dashboard statistics
app.get('/dashboard/stats', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const [
      totalMembers,
      activeMemberships,
      expiringSoon,
      totalRevenue,
      revenueThisMonth,
      popularSubscriptions
    ] = await Promise.all([
      prisma.member.count(),
      prisma.membership.count({
        where: {
          is_active: true,
          end_date: {
            gte: today
          }
        }
      }),
      prisma.membership.count({
        where: {
          is_active: true,
          end_date: {
            gte: today,
            lte: new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)
          }
        }
      }),
      prisma.payment.aggregate({
        _sum: {
          amount: true
        }
      }),
      prisma.payment.aggregate({
        where: {
          payment_date: {
            gte: new Date(today.getFullYear(), today.getMonth(), 1)
          }
        },
        _sum: {
          amount: true
        }
      }),
      prisma.membership.groupBy({
        by: ['subscriptionId'],
        _count: {
          id: true
        },
        orderBy: {
          _count: {
            id: 'desc'
          }
        },
        take: 5
      })
    ]);
    
    // Get subscription names for popular ones
    const popularWithNames = await Promise.all(
      popularSubscriptions.map(async (item) => {
        const sub = await prisma.subscription.findUnique({
          where: { id: item.subscriptionId }
        });
        return {
          subscriptionName: sub.name,
          count: item._count.id
        };
      })
    );
    
    res.json({
      totalMembers,
      activeMemberships,
      expiringSoon,
      totalRevenue: totalRevenue._sum.amount || 0,
      revenueThisMonth: revenueThisMonth._sum.amount || 0,
      popularSubscriptions: popularWithNames
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get member payment history
app.get('/members/:memberId/payments', async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      where: {
        memberId: Number(req.params.memberId)
      },
      include: {
        membership: {
          include: {
            subscription: true
          }
        }
      },
      orderBy: {
        payment_date: 'desc'
      }
    });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Gym management server running on http://localhost:${PORT}`);
});