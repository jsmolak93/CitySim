import { IncomeSource, ExpenseCategory } from '../models/GameState';
import { Building, BuildingType } from '../models/Building';
import { Citizen } from '../models/Citizen';
import { IEventSystem, GameEventTypes } from '../core/EventSystem';

export interface FinancialTransaction {
  id: string;
  amount: number;
  type: 'income' | 'expense';
  source?: IncomeSource;
  category?: ExpenseCategory;
  timestamp: number;
  description: string;
}

export interface TaxRates {
  residential: number;
  commercial: number;
  industrial: number;
}

export interface FinancialReport {
  currentBudget: number;
  totalIncome: number;
  totalExpenses: number;
  netIncome: number;
  incomeBySource: Map<IncomeSource, number>;
  expensesByCategory: Map<ExpenseCategory, number>;
  transactions: FinancialTransaction[];
  taxRates: TaxRates;
  debt: number;
  interestRate: number;
}

export interface IMoneySystem {
  getCurrentBudget(): number;
  addIncome(amount: number, source: IncomeSource, description?: string): void;
  addExpense(amount: number, category: ExpenseCategory, description?: string): void;
  calculateTaxRevenue(buildings: Building[], citizens: Citizen[]): number;
  canAfford(cost: number): boolean;
  setBudget(amount: number): void;
  getTaxRates(): TaxRates;
  setTaxRate(buildingType: keyof TaxRates, rate: number): boolean;
  getFinancialReport(): FinancialReport;
  processMonthlyFinances(buildings: Building[], citizens: Citizen[]): void;
  getDebt(): number;
  getInterestRate(): number;
  update(deltaTime: number): void;
}

export class MoneyService implements IMoneySystem {
  private budget: number;
  private transactions: FinancialTransaction[] = [];
  private taxRates: TaxRates = {
    residential: 0.05, // 5% tax rate
    commercial: 0.08,  // 8% tax rate
    industrial: 0.06   // 6% tax rate
  };
  private debt: number = 0;
  private interestRate: number = 0.02; // 2% monthly interest on debt
  private lastMonthlyUpdate: number = 0;
  private monthlyInterval: number = 30000; // 30 seconds = 1 month in simulation
  
  // Tax rate limits
  private readonly MIN_TAX_RATE = 0.01; // 1%
  private readonly MAX_TAX_RATE = 0.15; // 15%

  constructor(
    private eventSystem: IEventSystem,
    initialBudget: number = 50000
  ) {
    this.budget = initialBudget;
    this.lastMonthlyUpdate = Date.now();
  }

  getCurrentBudget(): number {
    return this.budget;
  }

  setBudget(amount: number): void {
    const oldBudget = this.budget;
    this.budget = amount;
    
    this.eventSystem.emit({
      type: GameEventTypes.BUDGET_CHANGED,
      data: { 
        oldBudget, 
        newBudget: amount,
        change: amount - oldBudget
      },
      timestamp: Date.now()
    });
  }

  addIncome(amount: number, source: IncomeSource, description?: string): void {
    if (amount <= 0) return;

    const transaction: FinancialTransaction = {
      id: this.generateTransactionId(),
      amount,
      type: 'income',
      source,
      timestamp: Date.now(),
      description: description || `Income from ${source}`
    };

    this.transactions.push(transaction);
    this.budget += amount;

    this.eventSystem.emit({
      type: GameEventTypes.TAX_COLLECTED,
      data: { 
        amount, 
        source, 
        newBudget: this.budget,
        transaction
      },
      timestamp: Date.now()
    });
  }

  addExpense(amount: number, category: ExpenseCategory, description?: string): void {
    if (amount <= 0) return;

    const transaction: FinancialTransaction = {
      id: this.generateTransactionId(),
      amount,
      type: 'expense',
      category,
      timestamp: Date.now(),
      description: description || `Expense for ${category}`
    };

    this.transactions.push(transaction);
    this.budget -= amount;

    // If budget goes negative, add to debt
    if (this.budget < 0) {
      this.debt += Math.abs(this.budget);
      this.budget = 0;
    }

    this.eventSystem.emit({
      type: GameEventTypes.EXPENSE_INCURRED,
      data: { 
        amount, 
        category, 
        newBudget: this.budget,
        newDebt: this.debt,
        transaction
      },
      timestamp: Date.now()
    });
  }

  calculateTaxRevenue(buildings: Building[], citizens: Citizen[]): number {
    let totalTaxRevenue = 0;

    // Calculate building-based taxes
    for (const building of buildings) {
      let taxRate = 0;
      let taxableValue = building.cost * 0.1; // 10% of building cost as annual taxable value

      switch (building.type) {
        case BuildingType.RESIDENTIAL:
          taxRate = this.taxRates.residential;
          break;
        case BuildingType.COMMERCIAL:
          taxRate = this.taxRates.commercial;
          // Commercial buildings generate more tax based on efficiency
          taxableValue *= building.efficiency;
          break;
        case BuildingType.INDUSTRIAL:
          taxRate = this.taxRates.industrial;
          // Industrial buildings generate tax based on efficiency
          taxableValue *= building.efficiency;
          break;
        default:
          // Infrastructure buildings (power plants, etc.) don't generate tax revenue
          continue;
      }

      totalTaxRevenue += taxableValue * taxRate;
    }

    // Calculate citizen-based taxes (income tax)
    const citizenTaxPerPerson = 100; // Base monthly tax per citizen
    totalTaxRevenue += citizens.length * citizenTaxPerPerson;

    return Math.round(totalTaxRevenue);
  }

  canAfford(cost: number): boolean {
    return this.budget >= cost;
  }

  getTaxRates(): TaxRates {
    return { ...this.taxRates };
  }

  setTaxRate(buildingType: keyof TaxRates, rate: number): boolean {
    if (rate < this.MIN_TAX_RATE || rate > this.MAX_TAX_RATE) {
      return false;
    }

    this.taxRates[buildingType] = rate;
    return true;
  }

  getFinancialReport(): FinancialReport {
    const incomeBySource = new Map<IncomeSource, number>();
    const expensesByCategory = new Map<ExpenseCategory, number>();
    let totalIncome = 0;
    let totalExpenses = 0;

    // Calculate totals from transactions
    for (const transaction of this.transactions) {
      if (transaction.type === 'income' && transaction.source) {
        const current = incomeBySource.get(transaction.source) || 0;
        incomeBySource.set(transaction.source, current + transaction.amount);
        totalIncome += transaction.amount;
      } else if (transaction.type === 'expense' && transaction.category) {
        const current = expensesByCategory.get(transaction.category) || 0;
        expensesByCategory.set(transaction.category, current + transaction.amount);
        totalExpenses += transaction.amount;
      }
    }

    return {
      currentBudget: this.budget,
      totalIncome,
      totalExpenses,
      netIncome: totalIncome - totalExpenses,
      incomeBySource,
      expensesByCategory,
      transactions: [...this.transactions],
      taxRates: { ...this.taxRates },
      debt: this.debt,
      interestRate: this.interestRate
    };
  }

  processMonthlyFinances(buildings: Building[], citizens: Citizen[]): void {
    // Calculate and collect tax revenue
    const taxRevenue = this.calculateTaxRevenue(buildings, citizens);
    if (taxRevenue > 0) {
      this.addIncome(taxRevenue, IncomeSource.RESIDENTIAL_TAX, 'Monthly tax collection');
    }

    // Calculate maintenance costs
    let maintenanceCosts = 0;
    for (const building of buildings) {
      maintenanceCosts += building.maintenanceCost;
    }

    if (maintenanceCosts > 0) {
      this.addExpense(maintenanceCosts, ExpenseCategory.MAINTENANCE, 'Monthly building maintenance');
    }

    // Apply interest on debt
    if (this.debt > 0) {
      const interestCharge = Math.round(this.debt * this.interestRate);
      this.debt += interestCharge;
      this.addExpense(interestCharge, ExpenseCategory.SERVICES, 'Interest on city debt');
    }
  }

  getDebt(): number {
    return this.debt;
  }

  getInterestRate(): number {
    return this.interestRate;
  }

  update(deltaTime: number): void {
    const currentTime = Date.now();
    
    // Check if it's time for monthly financial processing
    if (currentTime - this.lastMonthlyUpdate >= this.monthlyInterval) {
      // This will be called by the simulation engine with building and citizen data
      this.lastMonthlyUpdate = currentTime;
    }
  }

  private generateTransactionId(): string {
    return `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Method to clear old transactions (keep only last 100)
  private cleanupTransactions(): void {
    if (this.transactions.length > 100) {
      this.transactions = this.transactions.slice(-100);
    }
  }
}