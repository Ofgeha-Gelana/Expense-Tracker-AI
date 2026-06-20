"use client";

import { useState } from "react";
import { Expense, CATEGORIES, Category } from "@/lib/types";
import { getTodayString } from "@/lib/utils";
import { Input } from "./ui/Input";
import { Select } from "./ui/Select";
import { Button } from "./ui/Button";

interface ExpenseFormProps {
  initial?: Expense;
  onSubmit: (data: Omit<Expense, "id" | "createdAt">) => void;
  onCancel: () => void;
  submitLabel?: string;
}

interface FormErrors {
  date?: string;
  amount?: string;
  description?: string;
}

export function ExpenseForm({
  initial,
  onSubmit,
  onCancel,
  submitLabel = "Add Expense",
}: ExpenseFormProps) {
  const [date, setDate] = useState(initial?.date ?? getTodayString());
  const [amount, setAmount] = useState(initial?.amount.toFixed(2) ?? "");
  const [category, setCategory] = useState<Category>(
    initial?.category ?? "Food"
  );
  const [description, setDescription] = useState(initial?.description ?? "");
  const [errors, setErrors] = useState<FormErrors>({});

  function validate(): boolean {
    const e: FormErrors = {};
    if (!date) e.date = "Date is required";
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0)
      e.amount = "Enter a valid amount greater than 0";
    if (!description.trim()) e.description = "Description is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    onSubmit({
      date,
      amount: parseFloat(Number(amount).toFixed(2)),
      category,
      description: description.trim(),
    });
  }

  const categoryOptions = CATEGORIES.map((c) => ({ value: c, label: c }));

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <Input
          id="date"
          label="Date"
          type="date"
          value={date}
          max={getTodayString()}
          onChange={(e) => setDate(e.target.value)}
          error={errors.date}
        />
        <Input
          id="amount"
          label="Amount ($)"
          type="number"
          step="0.01"
          min="0.01"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={errors.amount}
        />
      </div>
      <Select
        id="category"
        label="Category"
        value={category}
        onChange={(e) => setCategory(e.target.value as Category)}
        options={categoryOptions}
      />
      <Input
        id="description"
        label="Description"
        type="text"
        placeholder="What was this expense for?"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        error={errors.description}
        maxLength={120}
      />
      <div className="flex gap-3 pt-2">
        <Button type="submit" className="flex-1">
          {submitLabel}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
