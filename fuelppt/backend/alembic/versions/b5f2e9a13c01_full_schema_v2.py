"""Full schema v2 - add pin auth fields, personalization, healthkit tables

Revision ID: b5f2e9a13c01
Revises: a2d4887e37d7
Create Date: 2026-05-09

Additive migration: adds new columns to existing tables and creates new tables.
Old columns (email, hashed_password) are left in place.

If starting fresh on a new Raspberry Pi (no existing data):
  Delete fuelpt.db and restart backend — create_all handles everything.
If upgrading existing DB: run `alembic upgrade head`.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b5f2e9a13c01'
down_revision: Union[str, Sequence[str], None] = 'a2d4887e37d7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _add_col(table: str, col: sa.Column) -> None:
    try:
        op.add_column(table, col)
    except Exception:
        pass  # column already exists


def upgrade() -> None:
    # ── users ─────────────────────────────────────────────────────────────────
    _add_col('users', sa.Column('name', sa.String(100), nullable=False, server_default=''))
    _add_col('users', sa.Column('pin_hash', sa.String(255), nullable=False, server_default=''))
    _add_col('users', sa.Column('birth_date', sa.Date(), nullable=True))
    _add_col('users', sa.Column('biological_sex', sa.String(30), nullable=True))
    _add_col('users', sa.Column('somatotype', sa.String(30), nullable=True))
    _add_col('users', sa.Column('metabolism_speed', sa.String(20), nullable=True))
    _add_col('users', sa.Column('is_active', sa.Boolean(), nullable=False, server_default='1'))
    _add_col('users', sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True))

    # ── user_preferences ──────────────────────────────────────────────────────
    _add_col('user_preferences', sa.Column('dietary_restrictions', sa.Text(), nullable=False, server_default='[]'))
    _add_col('user_preferences', sa.Column('meals_per_day', sa.Integer(), nullable=False, server_default='4'))
    _add_col('user_preferences', sa.Column('apple_watch_sync', sa.Boolean(), nullable=False, server_default='0'))
    _add_col('user_preferences', sa.Column('adjust_calories_with_watch', sa.Boolean(), nullable=False, server_default='1'))
    _add_col('user_preferences', sa.Column('notification_settings', sa.Text(), nullable=False, server_default='{}'))

    # ── foods ─────────────────────────────────────────────────────────────────
    _add_col('foods', sa.Column('user_id', sa.Uuid(), nullable=True))
    _add_col('foods', sa.Column('category', sa.String(50), nullable=True))
    _add_col('foods', sa.Column('serving_size_g', sa.Float(), nullable=False, server_default='100'))
    _add_col('foods', sa.Column('fiber', sa.Float(), nullable=False, server_default='0'))
    _add_col('foods', sa.Column('source', sa.String(50), nullable=False, server_default='system'))
    _add_col('foods', sa.Column('use_count', sa.Integer(), nullable=False, server_default='0'))
    _add_col('foods', sa.Column('last_used_at', sa.DateTime(timezone=True), nullable=True))
    _add_col('foods', sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True))

    # ── meals ─────────────────────────────────────────────────────────────────
    _add_col('meals', sa.Column('meal_type', sa.String(20), nullable=False, server_default='other'))
    _add_col('meals', sa.Column('meal_date', sa.Date(), nullable=True))
    _add_col('meals', sa.Column('total_calories', sa.Float(), nullable=False, server_default='0'))
    _add_col('meals', sa.Column('total_protein', sa.Float(), nullable=False, server_default='0'))
    _add_col('meals', sa.Column('total_carbs', sa.Float(), nullable=False, server_default='0'))
    _add_col('meals', sa.Column('total_fat', sa.Float(), nullable=False, server_default='0'))
    _add_col('meals', sa.Column('total_fiber', sa.Float(), nullable=False, server_default='0'))
    _add_col('meals', sa.Column('logged_at', sa.DateTime(timezone=True), nullable=True))

    # ── meal_items ────────────────────────────────────────────────────────────
    _add_col('meal_items', sa.Column('calories', sa.Float(), nullable=False, server_default='0'))
    _add_col('meal_items', sa.Column('protein_g', sa.Float(), nullable=False, server_default='0'))
    _add_col('meal_items', sa.Column('carbs_g', sa.Float(), nullable=False, server_default='0'))
    _add_col('meal_items', sa.Column('fat_g', sa.Float(), nullable=False, server_default='0'))
    _add_col('meal_items', sa.Column('fiber_g', sa.Float(), nullable=False, server_default='0'))
    _add_col('meal_items', sa.Column('input_method', sa.String(20), nullable=True))
    _add_col('meal_items', sa.Column('ai_confidence', sa.Float(), nullable=True))

    # ── body_profiles ─────────────────────────────────────────────────────────
    _add_col('body_profiles', sa.Column('goal', sa.String(30), nullable=True))
    _add_col('body_profiles', sa.Column('surplus_strategy', sa.String(20), nullable=True))

    # ── daily_summaries ───────────────────────────────────────────────────────
    for col, default in [
        ('target_calories', '0'), ('target_protein', '0'),
        ('target_carbs', '0'), ('target_fat', '0'),
        ('calories_burned', '0'), ('meals_logged', '0'),
    ]:
        _add_col('daily_summaries', sa.Column(col, sa.Float(), nullable=False, server_default=default))
    _add_col('daily_summaries', sa.Column('adjusted_target_calories', sa.Float(), nullable=True))
    _add_col('daily_summaries', sa.Column('protein_target_met', sa.Boolean(), nullable=False, server_default='0'))
    _add_col('daily_summaries', sa.Column('calorie_target_met', sa.Boolean(), nullable=False, server_default='0'))

    # ── nutrition_targets ─────────────────────────────────────────────────────
    _add_col('nutrition_targets', sa.Column('valid_from', sa.Date(), nullable=True))
    _add_col('nutrition_targets', sa.Column('valid_to', sa.Date(), nullable=True))
    _add_col('nutrition_targets', sa.Column('fiber_g', sa.Float(), nullable=False, server_default='25'))
    _add_col('nutrition_targets', sa.Column('is_custom', sa.Boolean(), nullable=False, server_default='0'))

    # ── New tables ────────────────────────────────────────────────────────────
    try:
        op.create_table(
            'activity_logs',
            sa.Column('id', sa.Uuid(), primary_key=True),
            sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('log_date', sa.Date(), nullable=False),
            sa.Column('active_calories_burned', sa.Float(), nullable=False, server_default='0'),
            sa.Column('basal_calories_burned', sa.Float(), nullable=False, server_default='0'),
            sa.Column('steps', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('hrv_ms', sa.Float(), nullable=True),
            sa.Column('resting_heart_rate', sa.Integer(), nullable=True),
            sa.Column('sleep_hours', sa.Float(), nullable=True),
            sa.Column('workouts', sa.Text(), nullable=True),
            sa.Column('synced_at', sa.DateTime(timezone=True), nullable=True),
        )
    except Exception:
        pass

    try:
        op.create_table(
            'coach_messages',
            sa.Column('id', sa.Uuid(), primary_key=True),
            sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('role', sa.String(10), nullable=False),
            sa.Column('content', sa.Text(), nullable=False),
            sa.Column('message_type', sa.String(20), nullable=False, server_default='chat'),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        )
    except Exception:
        pass

    try:
        op.create_table(
            'food_favorites',
            sa.Column('id', sa.Uuid(), primary_key=True),
            sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('food_id', sa.Uuid(), sa.ForeignKey('foods.id', ondelete='CASCADE'), nullable=False),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        )
    except Exception:
        pass


def downgrade() -> None:
    pass
