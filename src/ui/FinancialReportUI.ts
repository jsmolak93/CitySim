import { IMoneySystem, FinancialReport, TaxRates } from '../services/MoneyService';
import { IncomeSource, ExpenseCategory } from '../models/GameState';

export interface IFinancialReportUI {
  showFinancialReport(): void;
  showTaxRateAdjustment(): void;
  updateDisplay(): void;
  hide(): void;
}

export class FinancialReportUI implements IFinancialReportUI {
  private container: HTMLElement;
  private isVisible: boolean = false;

  constructor(
    private moneySystem: IMoneySystem,
    containerId: string = 'financial-report-container'
  ) {
    this.container = document.getElementById(containerId) || this.createContainer(containerId);
  }

  showFinancialReport(): void {
    const report = this.moneySystem.getFinancialReport();
    
    this.container.innerHTML = this.generateFinancialReportHTML(report);
    this.container.style.display = 'block';
    this.isVisible = true;
  }

  showTaxRateAdjustment(): void {
    const taxRates = this.moneySystem.getTaxRates();
    
    this.container.innerHTML = this.generateTaxAdjustmentHTML(taxRates);
    this.container.style.display = 'block';
    this.isVisible = true;
    
    // Add event listeners for tax rate sliders
    this.attachTaxRateListeners();
  }

  updateDisplay(): void {
    if (this.isVisible) {
      this.showFinancialReport();
    }
  }

  hide(): void {
    this.container.style.display = 'none';
    this.isVisible = false;
  }

  private generateFinancialReportHTML(report: FinancialReport): string {
    const incomeBreakdown = this.generateIncomeBreakdown(report.incomeBySource);
    const expenseBreakdown = this.generateExpenseBreakdown(report.expensesByCategory);
    const recentTransactions = this.generateRecentTransactions(report.transactions.slice(-10));

    return `
      <div class="financial-report">
        <div class="report-header">
          <h2>Financial Report</h2>
          <button class="close-btn" onclick="this.parentElement.parentElement.parentElement.style.display='none'">×</button>
        </div>
        
        <div class="financial-summary">
          <div class="budget-info">
            <h3>Current Budget: $${report.currentBudget.toLocaleString()}</h3>
            ${report.debt > 0 ? `<div class="debt-warning">Debt: $${report.debt.toLocaleString()} (${(report.interestRate * 100).toFixed(1)}% monthly interest)</div>` : ''}
          </div>
          
          <div class="financial-metrics">
            <div class="metric">
              <label>Total Income:</label>
              <span class="income">+$${report.totalIncome.toLocaleString()}</span>
            </div>
            <div class="metric">
              <label>Total Expenses:</label>
              <span class="expense">-$${report.totalExpenses.toLocaleString()}</span>
            </div>
            <div class="metric">
              <label>Net Income:</label>
              <span class="${report.netIncome >= 0 ? 'income' : 'expense'}">${report.netIncome >= 0 ? '+' : ''}$${report.netIncome.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div class="tax-rates-display">
          <h3>Current Tax Rates</h3>
          <div class="tax-rate-item">Residential: ${(report.taxRates.residential * 100).toFixed(1)}%</div>
          <div class="tax-rate-item">Commercial: ${(report.taxRates.commercial * 100).toFixed(1)}%</div>
          <div class="tax-rate-item">Industrial: ${(report.taxRates.industrial * 100).toFixed(1)}%</div>
          <button class="adjust-taxes-btn" onclick="window.financialUI.showTaxRateAdjustment()">Adjust Tax Rates</button>
        </div>

        <div class="breakdown-section">
          <div class="income-breakdown">
            <h3>Income Breakdown</h3>
            ${incomeBreakdown}
          </div>
          
          <div class="expense-breakdown">
            <h3>Expense Breakdown</h3>
            ${expenseBreakdown}
          </div>
        </div>

        <div class="recent-transactions">
          <h3>Recent Transactions</h3>
          ${recentTransactions}
        </div>
      </div>
    `;
  }

  private generateTaxAdjustmentHTML(taxRates: TaxRates): string {
    return `
      <div class="tax-adjustment">
        <div class="report-header">
          <h2>Adjust Tax Rates</h2>
          <button class="close-btn" onclick="this.parentElement.parentElement.parentElement.style.display='none'">×</button>
        </div>
        
        <div class="tax-controls">
          <div class="tax-control">
            <label for="residential-tax">Residential Tax Rate:</label>
            <input type="range" id="residential-tax" min="1" max="15" step="0.5" value="${taxRates.residential * 100}">
            <span class="tax-value">${(taxRates.residential * 100).toFixed(1)}%</span>
          </div>
          
          <div class="tax-control">
            <label for="commercial-tax">Commercial Tax Rate:</label>
            <input type="range" id="commercial-tax" min="1" max="15" step="0.5" value="${taxRates.commercial * 100}">
            <span class="tax-value">${(taxRates.commercial * 100).toFixed(1)}%</span>
          </div>
          
          <div class="tax-control">
            <label for="industrial-tax">Industrial Tax Rate:</label>
            <input type="range" id="industrial-tax" min="1" max="15" step="0.5" value="${taxRates.industrial * 100}">
            <span class="tax-value">${(taxRates.industrial * 100).toFixed(1)}%</span>
          </div>
        </div>
        
        <div class="tax-impact-preview">
          <h3>Estimated Monthly Impact</h3>
          <div id="tax-impact-display">Adjust tax rates to see impact</div>
        </div>
        
        <div class="tax-actions">
          <button class="apply-btn" onclick="window.financialUI.applyTaxRates()">Apply Changes</button>
          <button class="cancel-btn" onclick="window.financialUI.showFinancialReport()">Cancel</button>
        </div>
      </div>
    `;
  }

  private generateIncomeBreakdown(incomeBySource: Map<IncomeSource, number>): string {
    if (incomeBySource.size === 0) {
      return '<div class="no-data">No income recorded</div>';
    }

    let html = '<div class="breakdown-list">';
    for (const [source, amount] of incomeBySource) {
      const percentage = this.calculatePercentage(amount, Array.from(incomeBySource.values()));
      html += `
        <div class="breakdown-item">
          <span class="source">${this.formatIncomeSource(source)}</span>
          <span class="amount">$${amount.toLocaleString()}</span>
          <span class="percentage">(${percentage.toFixed(1)}%)</span>
        </div>
      `;
    }
    html += '</div>';
    return html;
  }

  private generateExpenseBreakdown(expensesByCategory: Map<ExpenseCategory, number>): string {
    if (expensesByCategory.size === 0) {
      return '<div class="no-data">No expenses recorded</div>';
    }

    let html = '<div class="breakdown-list">';
    for (const [category, amount] of expensesByCategory) {
      const percentage = this.calculatePercentage(amount, Array.from(expensesByCategory.values()));
      html += `
        <div class="breakdown-item">
          <span class="source">${this.formatExpenseCategory(category)}</span>
          <span class="amount">$${amount.toLocaleString()}</span>
          <span class="percentage">(${percentage.toFixed(1)}%)</span>
        </div>
      `;
    }
    html += '</div>';
    return html;
  }

  private generateRecentTransactions(transactions: any[]): string {
    if (transactions.length === 0) {
      return '<div class="no-data">No recent transactions</div>';
    }

    let html = '<div class="transaction-list">';
    for (const transaction of transactions) {
      const date = new Date(transaction.timestamp).toLocaleDateString();
      const typeClass = transaction.type === 'income' ? 'income' : 'expense';
      const sign = transaction.type === 'income' ? '+' : '-';
      
      html += `
        <div class="transaction-item">
          <span class="date">${date}</span>
          <span class="description">${transaction.description}</span>
          <span class="amount ${typeClass}">${sign}$${transaction.amount.toLocaleString()}</span>
        </div>
      `;
    }
    html += '</div>';
    return html;
  }

  private attachTaxRateListeners(): void {
    const residentialSlider = document.getElementById('residential-tax') as HTMLInputElement;
    const commercialSlider = document.getElementById('commercial-tax') as HTMLInputElement;
    const industrialSlider = document.getElementById('industrial-tax') as HTMLInputElement;

    if (residentialSlider) {
      residentialSlider.addEventListener('input', (e) => {
        const value = (e.target as HTMLInputElement).value;
        const valueSpan = residentialSlider.parentElement?.querySelector('.tax-value');
        if (valueSpan) valueSpan.textContent = `${value}%`;
        this.updateTaxImpactPreview();
      });
    }

    if (commercialSlider) {
      commercialSlider.addEventListener('input', (e) => {
        const value = (e.target as HTMLInputElement).value;
        const valueSpan = commercialSlider.parentElement?.querySelector('.tax-value');
        if (valueSpan) valueSpan.textContent = `${value}%`;
        this.updateTaxImpactPreview();
      });
    }

    if (industrialSlider) {
      industrialSlider.addEventListener('input', (e) => {
        const value = (e.target as HTMLInputElement).value;
        const valueSpan = industrialSlider.parentElement?.querySelector('.tax-value');
        if (valueSpan) valueSpan.textContent = `${value}%`;
        this.updateTaxImpactPreview();
      });
    }
  }

  private updateTaxImpactPreview(): void {
    // This would calculate estimated impact based on current city state
    const impactDisplay = document.getElementById('tax-impact-display');
    if (impactDisplay) {
      impactDisplay.textContent = 'Tax impact calculation would be implemented here';
    }
  }

  applyTaxRates(): void {
    const residentialSlider = document.getElementById('residential-tax') as HTMLInputElement;
    const commercialSlider = document.getElementById('commercial-tax') as HTMLInputElement;
    const industrialSlider = document.getElementById('industrial-tax') as HTMLInputElement;

    if (residentialSlider && commercialSlider && industrialSlider) {
      const residentialRate = parseFloat(residentialSlider.value) / 100;
      const commercialRate = parseFloat(commercialSlider.value) / 100;
      const industrialRate = parseFloat(industrialSlider.value) / 100;

      const success = [
        this.moneySystem.setTaxRate('residential', residentialRate),
        this.moneySystem.setTaxRate('commercial', commercialRate),
        this.moneySystem.setTaxRate('industrial', industrialRate)
      ].every(result => result);

      if (success) {
        this.showMessage('Tax rates updated successfully!', 'success');
        this.showFinancialReport();
      } else {
        this.showMessage('Failed to update tax rates. Please check the values.', 'error');
      }
    }
  }

  private calculatePercentage(value: number, values: number[]): number {
    const total = values.reduce((sum, val) => sum + val, 0);
    return total > 0 ? (value / total) * 100 : 0;
  }

  private formatIncomeSource(source: IncomeSource): string {
    switch (source) {
      case IncomeSource.RESIDENTIAL_TAX:
        return 'Residential Tax';
      case IncomeSource.COMMERCIAL_TAX:
        return 'Commercial Tax';
      case IncomeSource.INDUSTRIAL_TAX:
        return 'Industrial Tax';
      default:
        return source;
    }
  }

  private formatExpenseCategory(category: ExpenseCategory): string {
    switch (category) {
      case ExpenseCategory.CONSTRUCTION:
        return 'Construction';
      case ExpenseCategory.MAINTENANCE:
        return 'Maintenance';
      case ExpenseCategory.SERVICES:
        return 'Services';
      default:
        return category;
    }
  }

  private createContainer(containerId: string): HTMLElement {
    const container = document.createElement('div');
    container.id = containerId;
    container.className = 'financial-report-container';
    container.style.display = 'none';
    document.body.appendChild(container);
    return container;
  }

  private showMessage(message: string, type: 'success' | 'error'): void {
    // Simple message display - could be enhanced with a proper notification system
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    messageDiv.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 10px 20px;
      border-radius: 4px;
      color: white;
      background-color: ${type === 'success' ? '#4CAF50' : '#f44336'};
      z-index: 1000;
    `;
    
    document.body.appendChild(messageDiv);
    
    setTimeout(() => {
      document.body.removeChild(messageDiv);
    }, 3000);
  }
}